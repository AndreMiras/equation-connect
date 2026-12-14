import { act, render, screen } from "@testing-library/react";
import { createClient, FirebaseConfig } from "equation-connect";
import { Auth, onAuthStateChanged, User } from "firebase/auth";
import { useContext } from "react";

import { UserContext, UserContextProvider } from "./provider";

vi.mock("equation-connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("equation-connect")>()),
  createClient: vi.fn(),
}));
vi.mock("firebase/auth", () => ({ onAuthStateChanged: vi.fn() }));

const auth = {} as Auth;
const unsubscribe = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(createClient, { partial: true }).mockReturnValue({ auth });
  vi.mocked(onAuthStateChanged).mockReturnValue(unsubscribe);
});

const TestConsumer = () => {
  const { user } = useContext(UserContext);
  return (
    <div>
      <span data-testid="uid">{user.uid}</span>
      <span data-testid="email">{user.email ?? "null"}</span>
      <span data-testid="anonymous">{user.isAnonymous.toString()}</span>
    </div>
  );
};

test("provides anonymous user by default", () => {
  render(
    <UserContextProvider>
      <TestConsumer />
    </UserContextProvider>,
  );
  expect(screen.getByTestId("uid")).toHaveTextContent("");
  expect(screen.getByTestId("email")).toHaveTextContent("null");
  expect(screen.getByTestId("anonymous")).toHaveTextContent("true");
});

test("observes the active client's auth state until the provider unmounts", () => {
  const { unmount } = render(
    <UserContextProvider>
      <TestConsumer />
    </UserContextProvider>,
  );
  expect(createClient).toHaveBeenCalledWith(FirebaseConfig.EquationConnect);
  expect(onAuthStateChanged).toHaveBeenCalledWith(auth, expect.any(Function));
  const onAuthChange = vi.mocked(onAuthStateChanged).mock.calls[0][1] as (
    user: User | null,
  ) => void;
  act(() =>
    onAuthChange({ uid: "u1", email: "a@b.com", isAnonymous: false } as User),
  );
  expect(screen.getByTestId("uid")).toHaveTextContent("u1");
  expect(screen.getByTestId("email")).toHaveTextContent("a@b.com");
  expect(screen.getByTestId("anonymous")).toHaveTextContent("false");

  act(() => onAuthChange(null));
  expect(screen.getByTestId("anonymous")).toHaveTextContent("true");
  unmount();
  expect(unsubscribe).toHaveBeenCalledOnce();
});
