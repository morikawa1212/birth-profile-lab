// SPDX-License-Identifier: AGPL-3.0-or-later
import { render } from "preact";
import { App } from "./App";
import "./app.css";
import "./glance/glance.css";

// 読み込み中の文(index.html)を消してから描く。残すと画面のいちばん下に出続ける
const root = document.getElementById("app")!;
root.textContent = "";
render(<App />, root);
