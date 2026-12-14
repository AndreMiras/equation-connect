import { Client, createClient, FirebaseConfig } from "equation-connect";
import { onAuthStateChanged } from "firebase/auth";
import {
  createContext,
  FC,
  PropsWithChildren,
  useEffect,
  useRef,
  useState,
} from "react";

type User = {
  uid: string;
  email: string | null;
  isAnonymous: boolean;
};

type Session = {
  client: Client | null;
  config: FirebaseConfig;
  user: User;
};

type UserContextType = Session & {
  authBusy: boolean;
  selectConfig: (config: FirebaseConfig) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const anonymousUser = {
  uid: "",
  email: null,
  isAnonymous: true,
};

const initialSession: Session = {
  client: null,
  config: FirebaseConfig.EquationConnect,
  user: anonymousUser,
};

const UserContext = createContext<UserContextType>({
  ...initialSession,
  authBusy: false,
  selectConfig: async () => {},
  signIn: async () => {},
  signOut: async () => {},
});

const UserContextProvider: FC<PropsWithChildren> = ({ children }) => {
  const [session, setSession] = useState(initialSession);
  const [authBusy, setAuthBusy] = useState(false);
  const authPending = useRef(false);
  const { client, config } = session;

  useEffect(() => {
    const client = createClient(initialSession.config);
    setSession({ ...initialSession, client });
  }, []);

  useEffect(() => {
    if (!client) return;
    return onAuthStateChanged(client.auth, (user) => {
      setSession((current) =>
        current.client === client
          ? { ...current, user: user ?? anonymousUser }
          : current,
      );
    });
  }, [client]);

  const runAuthAction = async (action: () => Promise<void>) => {
    if (authPending.current) return;
    authPending.current = true;
    setAuthBusy(true);
    try {
      await action();
    } finally {
      authPending.current = false;
      setAuthBusy(false);
    }
  };

  const selectConfig = (nextConfig: FirebaseConfig) =>
    runAuthAction(async () => {
      if (client && config === nextConfig) return;
      setSession({ ...initialSession, config: nextConfig });
      // The SDK uses the default Firebase app for both backends.
      await client?.logout();
      const nextClient = createClient(nextConfig);
      setSession({ ...initialSession, config: nextConfig, client: nextClient });
    });

  const signIn = (email: string, password: string) =>
    runAuthAction(async () => {
      const activeClient = client ?? createClient(config);
      if (!client) setSession({ ...session, client: activeClient });
      const user = await activeClient.login(email, password);
      setSession((current) =>
        current.client === activeClient ? { ...current, user } : current,
      );
    });

  const signOut = () =>
    runAuthAction(async () => {
      setSession({ ...initialSession, config });
      await client?.logout();
    });

  return (
    <UserContext.Provider
      value={{ ...session, authBusy, selectConfig, signIn, signOut }}
    >
      {children}
    </UserContext.Provider>
  );
};

export type { User };
export { anonymousUser, UserContext, UserContextProvider };
