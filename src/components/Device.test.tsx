import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Client, DeviceStatus, DeviceType } from "equation-connect";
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
});

test("asks signed-out users to sign in before reading device data", () => {
  renderWithProviders(<Device />, { client });
  expect(screen.getByText("Sign in to view this device.")).toBeInTheDocument();
  expect(client.getDevice).not.toHaveBeenCalled();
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
