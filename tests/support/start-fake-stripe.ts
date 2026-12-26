import { FakeStripe } from "./fake-stripe";

const [port, webhookUrl] = process.argv.slice(2);
new FakeStripe(webhookUrl).start(Number(port));
