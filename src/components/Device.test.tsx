import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Client,
  DeviceStatus,
  DeviceType,
  MonthlyEnergyHistoryType,
} from "equation-connect";
import { onValue, ref } from "firebase/database";

import { renderWithProviders } from "../test-utils";
import Device from "./Device";

vi.mock("firebase/database", () => ({
  ref: vi.fn(),
  onValue: vi.fn(),
}));
vi.mock("react-router", async () => ({
  ...(await vi.importActual("react-router")),
  useParams: () => ({ id: "device-abc" }),
}));

const mockDeviceData = {
  name: "Living Room Heater",
  temp: 21,
  temp_calc: 20.5,
  temp_probe: 19.8,
  backlight: 5,
  backlight_on: 1,
  nominal_power: 1500,
  status: DeviceStatus.Comfort,
  power: true,
};

const mockDevice = {
  data: mockDeviceData,
} as DeviceType;

const client = {
  database: {} as Client["database"],
  getDevice: vi.fn<Client["getDevice"]>(),
  getDeviceMonthlyEnergy: vi.fn<Client["getDeviceMonthlyEnergy"]>(),
  setDevicePowerOff: vi.fn().mockResolvedValue(undefined),
  setDevicePreset: vi.fn().mockResolvedValue(undefined),
  updateDeviceTemperature: vi.fn().mockResolvedValue(undefined),
};
const unsubscribe = vi.fn();

const renderDevice = () =>
  renderWithProviders(<Device />, {
    client,
    user: { uid: "user-123", email: "test@example.com", isAnonymous: false },
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ref).mockReturnValue("mock-ref" as any);
  vi.mocked(onValue).mockReturnValue(unsubscribe);
  client.getDevice.mockReset().mockResolvedValue(mockDevice);
  client.getDeviceMonthlyEnergy.mockReset().mockResolvedValue(null);
});

test("asks signed-out users to sign in before reading device data", () => {
  renderWithProviders(<Device />, { client });
  expect(screen.getByText("Sign in to view this device.")).toBeInTheDocument();
  expect(client.getDevice).not.toHaveBeenCalled();
  expect(client.getDeviceMonthlyEnergy).not.toHaveBeenCalled();
});

test("renders loading state while device is loading", () => {
  client.getDevice.mockReturnValue(new Promise(() => {}));
  renderDevice();
  expect(screen.getByText("Loading device...")).toBeInTheDocument();
});

test("fetches device and renders after load", async () => {
  renderDevice();

  expect(client.getDevice).toHaveBeenCalledWith("device-abc");
  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });
});

test("subscribes to real-time updates and unsubscribes on unmount", async () => {
  const { unmount } = renderDevice();

  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });

  expect(ref).toHaveBeenCalledWith(client.database, "devices/device-abc/data");
  expect(onValue).toHaveBeenCalledWith(
    "mock-ref",
    expect.any(Function),
    expect.any(Function),
  );
  unmount();
  expect(unsubscribe).toHaveBeenCalledOnce();
});

test("onValue callback updates displayed data", async () => {
  renderDevice();

  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });

  // Simulate real-time update
  const onValueCallback = vi.mocked(onValue).mock.calls[0][1];
  act(() => {
    (onValueCallback as any)({
      val: () => ({ ...mockDeviceData, temp: 25 }),
    });
  });

  await waitFor(() => {
    expect(screen.getByText("25")).toBeInTheDocument();
  });
});

test("preset change calls setDevicePreset", async () => {
  renderDevice();

  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });

  await userEvent.click(screen.getByLabelText("Eco"));
  expect(client.setDevicePreset).toHaveBeenCalledWith(
    "device-abc",
    DeviceStatus.Eco,
  );
});

test("power off calls setDevicePowerOff", async () => {
  renderDevice();

  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });

  await userEvent.click(screen.getByLabelText("Off"));
  expect(client.setDevicePowerOff).toHaveBeenCalledWith("device-abc");
});

test("temperature plus button calls updateDeviceTemperature", async () => {
  renderDevice();

  await waitFor(() => {
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
  });

  await userEvent.click(screen.getByLabelText("Increase temperature"));

  expect(client.updateDeviceTemperature).toHaveBeenCalledWith(
    "device-abc",
    21.5,
  );
});

describe("energy history", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 0, 15, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("shows the current month's daily kWh and distinguishes zero from gaps", async () => {
    client.getDeviceMonthlyEnergy.mockResolvedValue({
      "01": { kw_h: 0 },
      "03": { cost: 1 },
      "04": { kw_h: 2.5 },
    });
    renderDevice();

    await userEvent.click(await screen.findByText("Daily readings"));
    expect(client.getDeviceMonthlyEnergy).toHaveBeenCalledWith(
      "device-abc",
      2026,
      1,
    );
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
    expect(screen.getByTitle("Day 1: 0 kWh")).toBeInTheDocument();
    expect(screen.queryByTitle(/^Day 2:/)).not.toBeInTheDocument();

    const table = within(
      screen.getByRole("table", { name: "Daily energy for January 2026" }),
    );
    expect(table.getByRole("row", { name: "1 0" })).toBeInTheDocument();
    expect(table.getByRole("row", { name: "2 No data" })).toBeInTheDocument();
    expect(table.getByRole("row", { name: "3 No data" })).toBeInTheDocument();
    expect(table.getByRole("row", { name: "4 2.5" })).toBeInTheDocument();
  });

  test("navigates across a year boundary and ignores a late result for the previous selection", async () => {
    const pending = Promise.withResolvers<MonthlyEnergyHistoryType | null>();
    client.getDeviceMonthlyEnergy.mockReturnValueOnce(pending.promise);
    renderDevice();
    expect(
      await screen.findByText("Loading energy history…"),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Previous month" }),
    );
    expect(client.getDeviceMonthlyEnergy).toHaveBeenLastCalledWith(
      "device-abc",
      2025,
      12,
    );
    expect(screen.getByText("December 2025")).toBeInTheDocument();
    expect(
      await screen.findByText("No daily energy readings for this month."),
    ).toBeInTheDocument();

    await act(async () => pending.resolve({ "01": { kw_h: 3 } }));
    expect(screen.queryByText("Daily readings")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(client.getDeviceMonthlyEnergy).toHaveBeenLastCalledWith(
      "device-abc",
      2026,
      1,
    );
  });

  test("can retry a failed monthly read without reloading device controls", async () => {
    client.getDeviceMonthlyEnergy
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({ "01": { kw_h: 1 } });
    renderDevice();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load energy history.",
    );
    expect(screen.getByText("Living Room Heater")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByTitle("Day 1: 1 kWh")).toBeInTheDocument();
    expect(client.getDevice).toHaveBeenCalledOnce();
    expect(client.getDeviceMonthlyEnergy).toHaveBeenCalledTimes(2);
  });
});
