import { useEffect, useState } from "react";
import { getAppVersion } from "@/ipc/app";
import AppShell from "./AppShell";
import RootLayout from "./RootLayout";

function App() {
  const [version, setVersion] = useState("");

  useEffect(() => {
    getAppVersion().then(setVersion).catch(console.error);
  }, []);

  return (
    <RootLayout>
      <AppShell version={version} />
    </RootLayout>
  );
}

export default App;
