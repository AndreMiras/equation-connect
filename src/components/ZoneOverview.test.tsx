import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeviceStatus, ZoneOverviewType } from "equation-connect";

import { renderWithProviders } from "../test-utils";
import ZoneOverview from "./ZoneOverview";
import ZonesOverview from "./ZonesOverview";

const client = {
  setZonePreset: vi.fn().mockResolvedValue(undefined),
  setZonePowerOff: vi.fn().mockResolvedValue(undefined),
  updateZone: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  client.updateZone.mockReset().mockResolvedValue(undefined);
});

const installationId = "-OqGNxWzMGLOcFc5Vcsr";
const zoneProps: ZoneOverviewType = {
  comfort: 22,
  devices: {
    D89DDF3A7D80D89DDF3A7D80: true,
    F9097F334FC4F9097F334FC4: true,
  },
  eco: 16,
  id: "-MpGOkgR4zExLBUDUafq",
  mode: "manual",
  name: "Living room",
  power: true,
  temp: 21,
  type: "radiator",
  status: DeviceStatus.Comfort,
};

test("ZoneOverview renders zone name and device cards", () => {
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
  );
  expect(screen.getByText("Living room")).toBeInTheDocument();
  expect(screen.getByText("D89DDF3A7D80D89DDF3A7D80")).toBeInTheDocument();
  expect(screen.getByText("F9097F334FC4F9097F334FC4")).toBeInTheDocument();
});

test("ZoneOverview devices is optional", () => {
  const zoneProps2 = { ...zoneProps };
  delete zoneProps2.devices;
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps2} />,
  );
  expect(screen.getByText("Living room")).toBeInTheDocument();
});

test("renaming patches the zone by its record key and shows the name after confirmation", async () => {
  const pending = Promise.withResolvers<void>();
  client.updateZone.mockReturnValueOnce(pending.promise);
  const zoneId = "zone-record-key";
  renderWithProviders(
    <ZonesOverview
      installationId={installationId}
      zones={{ [zoneId]: zoneProps }}
    />,
    { client },
  );
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Rename zone Living room" }),
  );
  const input = screen.getByRole("textbox", { name: "Zone name" });
  expect(input).toHaveValue("Living room");
  await user.clear(input);
  await user.type(input, "  Sitting room  {Enter}");

  expect(client.updateZone).toHaveBeenCalledOnce();
  expect(client.updateZone).toHaveBeenCalledWith(installationId, zoneId, {
    name: "Sitting room",
  });
  expect(
    screen.getByRole("heading", { name: "Living room" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  expect(input).toBeDisabled();

  await act(async () => pending.resolve());
  expect(
    screen.getByRole("heading", { name: "Sitting room" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("textbox", { name: "Zone name" }),
  ).not.toBeInTheDocument();
});

test("blank and unchanged names cannot be saved, and cancel discards the draft", async () => {
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
    { client },
  );
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Rename zone Living room" }),
  );
  const input = screen.getByRole("textbox", { name: "Zone name" });
  const save = screen.getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.clear(input);
  await user.type(input, "   ");
  expect(save).toBeDisabled();
  await user.keyboard("{Enter}");
  await user.type(input, "Dining room");
  expect(save).toBeEnabled();

  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(
    screen.getByRole("heading", { name: "Living room" }),
  ).toBeInTheDocument();
  expect(client.updateZone).not.toHaveBeenCalled();
});

test("a rejected rename keeps the saved name and allows the draft to be retried", async () => {
  client.updateZone.mockRejectedValueOnce(
    Object.assign(new Error("Permission denied"), {
      code: "PERMISSION_DENIED",
    }),
  );
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
    { client },
  );
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Rename zone Living room" }),
  );
  const input = screen.getByRole("textbox", { name: "Zone name" });
  await user.clear(input);
  await user.type(input, "Office");
  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You don’t have permission to rename this zone.",
  );
  expect(
    screen.getByRole("heading", { name: "Living room" }),
  ).toBeInTheDocument();
  expect(input).toHaveValue("Office");

  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(
    await screen.findByRole("heading", { name: "Office" }),
  ).toBeInTheDocument();
  expect(client.updateZone).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("clicking preset calls setZonePreset and updates state", async () => {
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
    { client },
  );
  // Click one of the Eco preset buttons (there are multiple cards, each with preset buttons)
  const ecoButtons = screen.getAllByLabelText("Eco");
  await userEvent.click(ecoButtons[0]);
  expect(client.setZonePreset).toHaveBeenCalledWith(
    installationId,
    zoneProps.id,
    DeviceStatus.Eco,
  );
});

test("clicking off calls setZonePowerOff", async () => {
  renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
    { client },
  );
  const offButtons = screen.getAllByLabelText("Off");
  await userEvent.click(offButtons[0]);
  expect(client.setZonePowerOff).toHaveBeenCalledWith(
    installationId,
    zoneProps.id,
  );
});

test("useEffect syncs power and status props to state", () => {
  const { rerender } = renderWithProviders(
    <ZoneOverview installationId={installationId} zone={zoneProps} />,
  );
  const updatedZone = {
    ...zoneProps,
    power: false,
    status: DeviceStatus.Eco,
  };
  rerender(<ZoneOverview installationId={installationId} zone={updatedZone} />);
  // The Off button should now have active styling (power=false)
  const offButtons = screen.getAllByLabelText("Off");
  expect(offButtons[0].className).toContain("bg-inset");
});
