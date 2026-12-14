import { act, screen, waitFor } from "@testing-library/react";
import type { Client } from "equation-connect";

import { renderWithProviders } from "../test-utils";
import Installations from "./Installations";

vi.mock("./Installation", () => ({
  default: ({ id }: { id: string }) => (
    <div data-testid={`installation-${id}`}>{id}</div>
  ),
}));

const authenticatedUser = {
  uid: "user-123",
  email: "test@example.com",
  isAnonymous: false,
};
const getInstallations = vi.fn<Client["getInstallations"]>();
const options = { user: authenticatedUser, client: { getInstallations } };

beforeEach(() => {
  vi.clearAllMocks();
});

test("renders nothing before data loads", () => {
  getInstallations.mockReturnValue(new Promise(() => {}));
  const { container } = renderWithProviders(<Installations />, options);
  expect(container.querySelector("[data-testid]")).toBeNull();
});

test("fetches installations with user uid", async () => {
  getInstallations.mockResolvedValue({});
  renderWithProviders(<Installations />, options);
  expect(getInstallations).toHaveBeenCalledWith("user-123");
  // Flush the async getInstallations resolution to avoid act() warning
  await act(async () => {});
});

test("renders installations after fetch", async () => {
  const installation = {
    power: true,
    location: "Paris",
    latitude: 48.8566,
    longitude: 2.3522,
    zones: {},
  };
  getInstallations.mockResolvedValue({
    "install-1": { ...installation, name: "Home" },
    "install-2": { ...installation, name: "Office" },
  });
  renderWithProviders(<Installations />, options);
  await waitFor(() => {
    expect(screen.getByTestId("installation-install-1")).toBeInTheDocument();
    expect(screen.getByTestId("installation-install-2")).toBeInTheDocument();
  });
});
