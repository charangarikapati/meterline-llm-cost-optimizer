import { dbConfig } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { intakeConfigured } from "@/lib/intake";
import Home from "./home-client";

export const dynamic = "force-dynamic";

/**
 * The page asks the server what this build can do, so a missing key shows up as
 * a deliberate limit on first paint rather than as an error after a click.
 */
export default function Page() {
  const storage = Boolean(dbConfig());
  return (
    <Home
      intake={storage && intakeConfigured()}
      saving={storage}
      email={emailConfigured()}
    />
  );
}
