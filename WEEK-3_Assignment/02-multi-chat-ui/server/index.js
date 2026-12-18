import app from "./app.js";

const port = process.env.PORT || 8012;
app.listen(port, () => console.log(`Tutor API listening on port ${port}`));
