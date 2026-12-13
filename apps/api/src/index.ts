import "dotenv/config";
import { env } from "./config/env";
import { app } from "./app";

app.listen(env.PORT, () => {
  console.log(`Reelo API listening on port ${env.PORT}`);
});
