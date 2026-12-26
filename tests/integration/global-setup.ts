import { INTEGRATION_DATABASE_URL, migrate } from "../support/test-database";

export default function setup() {
  migrate(INTEGRATION_DATABASE_URL);
}
