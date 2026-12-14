import { screen } from "@testing-library/react";

import { renderWithProviders } from "../test-utils";
import Installation from "./Installation";

vi.mock("./ZonesOverview", () => ({
  default: ({ installationId }: { installationId: string }) => (
    <div data-testid="zones-overview">{installationId}</div>
  ),
}));

const installation = {
  name: "My Home",
  location: "Paris",
  latitude: 48.8566,
  longitude: 2.3522,
  zones: {},
};

test("renders installation name and location", () => {
  renderWithProviders(
    <Installation id="inst-1" installation={installation as any} />,
  );
  expect(screen.getByText("My Home")).toBeInTheDocument();
  expect(screen.getByText("Paris")).toBeInTheDocument();
});

test("renders ZonesOverview with installation id", () => {
  renderWithProviders(
    <Installation id="inst-1" installation={installation as any} />,
  );
  expect(screen.getByTestId("zones-overview")).toHaveTextContent("inst-1");
});
