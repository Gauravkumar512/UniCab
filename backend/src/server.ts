import { app } from "./app";
import { env } from "./config/env";
import "./worker";

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT}`);
});
