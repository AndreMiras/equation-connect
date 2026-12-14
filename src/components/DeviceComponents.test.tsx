import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithProviders } from "../test-utils";
import { NumberInput, SimplifiedBacklight } from "./Device";

describe("NumberInput", () => {
  test("displays the current value", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <NumberInput value={10} onChange={onChange} step={1} />,
    );
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  test("plus button increments by step", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <NumberInput
        value={10}
        onChange={onChange}
        step={0.5}
        label="Temperature"
      />,
    );
    await userEvent.click(screen.getByLabelText("Increase Temperature"));
    expect(onChange).toHaveBeenCalledWith(10.5);
  });

  test("minus button decrements by step", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <NumberInput
        value={10}
        onChange={onChange}
        step={2}
        label="Temperature"
      />,
    );
    await userEvent.click(screen.getByLabelText("Decrease Temperature"));
    expect(onChange).toHaveBeenCalledWith(8);
  });
});

describe("SimplifiedBacklight", () => {
  test("renders On and Off buttons", () => {
    renderWithProviders(
      <SimplifiedBacklight value={true} onChange={vi.fn()} />,
    );
    expect(screen.getByText("On")).toBeInTheDocument();
    expect(screen.getByText("Off")).toBeInTheDocument();
  });

  test("clicking Off calls onChange with false", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <SimplifiedBacklight value={true} onChange={onChange} />,
    );
    await userEvent.click(screen.getByText("Off"));
    expect(onChange).toHaveBeenCalledWith(false);
  });

  test("clicking On calls onChange with true", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <SimplifiedBacklight value={false} onChange={onChange} />,
    );
    await userEvent.click(screen.getByText("On"));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
