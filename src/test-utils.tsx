import { render, RenderOptions } from "@testing-library/react";
import type { Client } from "equation-connect";
import React, { FC, PropsWithChildren, useContext } from "react";
import { HashRouter as Router } from "react-router";

import { anonymousUser, User, UserContext } from "./context/provider";

interface WrapperOptions {
  user?: User;
  client?: Partial<Client>;
}

const createWrapper = ({
  user = anonymousUser,
  client,
}: WrapperOptions = {}): FC => {
  const Wrapper: FC<PropsWithChildren> = ({ children }) => {
    const defaults = useContext(UserContext);
    return (
      <UserContext.Provider
        value={{ ...defaults, user, client: (client as Client) ?? null }}
      >
        <Router>{children}</Router>
      </UserContext.Provider>
    );
  };
  return Wrapper;
};

const renderWithProviders = (
  ui: React.ReactElement,
  options: WrapperOptions & Omit<RenderOptions, "wrapper"> = {},
) => {
  const { user, client, ...renderOptions } = options;
  return render(ui, {
    wrapper: createWrapper({ user, client }),
    ...renderOptions,
  });
};

export { anonymousUser, renderWithProviders };
