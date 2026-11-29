import express from "express";
import "dotenv/config";

let PORT = process.env.PORT || 3000;

let app = express();

app.listen(PORT, () => `Server is running on port ${PORT}`);
