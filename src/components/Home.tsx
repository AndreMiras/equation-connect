import { useContext } from "react";

import { UserContext } from "../context/provider";
import Installations from "./Installations";

const Home = () => {
  const { user } = useContext(UserContext);
  return user.isAnonymous ? <div /> : <Installations key={user.uid} />;
};

export default Home;
