import app from "./app.js";

const port = process.env.PORT || 8011;
app.listen(port, () => console.log(`Tutor API listening on port ${port}`));
