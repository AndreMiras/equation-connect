import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Client, createClient, FirebaseConfig } from "equation-connect";
import { Auth, onAuthStateChanged, User } from "firebase/auth";

import { UserContextProvider } from "../context/provider";
import LoginOrLogout from "./LoginOrLogout";

vi.mock("equation-connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("equation-connect")>()),
  createClient: vi.fn(),
}));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: vi.fn(),
}));

const equation = {
  auth: {} as Auth,
  login: vi.fn<Client["login"]>(),
  logout: vi.fn<Client["logout"]>(),
};
const rointe = {
  auth: {} as Auth,
  login: vi.fn<Client["login"]>(),
  logout: vi.fn<Client["logout"]>(),
};
const authenticatedUser = {
  uid: "u1",
  email: "test@example.com",
  isAnonymous: false,
} as User;

const renderLogin = () =>
  render(
    <UserContextProvider>
      <LoginOrLogout />
    </UserContextProvider>,
  );

const submitCredentials = async () => {
  await userEvent.type(screen.getByLabelText("Email"), "test@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Login" }));
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createClient, { partial: true }).mockImplementation((config) =>
    config === FirebaseConfig.RointeConnect ? rointe : equation,
  );
  vi.mocked(onAuthStateChanged).mockReturnValue(() => {});
  equation.login.mockResolvedValue(authenticatedUser);
  rointe.login.mockResolvedValue(authenticatedUser);
  equation.logout.mockResolvedValue(undefined);
  rointe.logout.mockResolvedValue(undefined);
});

test("renders email and password fields and login button", () => {
  renderLogin();
  expect(screen.getByLabelText("Email")).toBeInTheDocument();
  expect(screen.getByLabelText("Password")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
});

test("login forwards credentials to the Equation client and shows Logout", async () => {
  renderLogin();
  await submitCredentials();
  expect(equation.login).toHaveBeenCalledWith("test@example.com", "secret");
  expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
});

test("login error is caught and logged", async () => {
  const error = new Error("auth failed");
  equation.login.mockRejectedValue(error);
  const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    renderLogin();
    await submitCredentials();
    await waitFor(() => expect(consoleSpy).toHaveBeenCalledWith(error));
    expect(screen.getByRole("button", { name: "Login" })).toBeEnabled();
  } finally {
    consoleSpy.mockRestore();
  }
});

test("switching to Rointe waits for the Equation client to close", async () => {
  const teardown = Promise.withResolvers<void>();
  const unsubscribe = vi.fn();
  equation.logout.mockReturnValueOnce(teardown.promise);
  vi.mocked(onAuthStateChanged).mockReturnValueOnce(unsubscribe);
  renderLogin();

  await userEvent.click(screen.getByRole("button", { name: "Login options" }));
  await userEvent.click(screen.getByRole("button", { name: "Rointe Login" }));
  expect(equation.logout).toHaveBeenCalledOnce();
  expect(unsubscribe).toHaveBeenCalledOnce();
  expect(createClient).not.toHaveBeenCalledWith(FirebaseConfig.RointeConnect);
  expect(screen.getByRole("button", { name: "Login" })).toBeDisabled();

  await act(async () => teardown.resolve());
  expect(createClient).toHaveBeenLastCalledWith(FirebaseConfig.RointeConnect);
  expect(onAuthStateChanged).toHaveBeenLastCalledWith(
    rointe.auth,
    expect.any(Function),
  );
  await submitCredentials();
  expect(rointe.login).toHaveBeenCalledWith("test@example.com", "secret");
  expect(equation.login).not.toHaveBeenCalled();
});

test("signing back in creates a client after logout completes", async () => {
  const teardown = Promise.withResolvers<void>();
  equation.logout.mockReturnValueOnce(teardown.promise);
  renderLogin();
  await submitCredentials();

  await userEvent.click(screen.getByRole("button", { name: "Logout" }));
  expect(equation.logout).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Login" })).toBeDisabled();
  expect(createClient).toHaveBeenCalledOnce();

  await act(async () => teardown.resolve());
  await submitCredentials();
  expect(createClient).toHaveBeenCalledTimes(2);
  expect(createClient).toHaveBeenLastCalledWith(FirebaseConfig.EquationConnect);
  expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument();
});
