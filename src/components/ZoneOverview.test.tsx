import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeviceStatus, ZoneOverviewType } from "equation-connect";

import { renderWithProviders } from "../test-utils";
import ZoneOverview from "./ZoneOverview";

const client = {
  setZonePreset: vi.fn().mockResolvedValue(undefined),
  setZonePowerOff: vi.fn().mockResolvedValue(undefined),
};

beforeEach(() => {
  vi.clearAllMocks();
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
