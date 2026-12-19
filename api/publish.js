// Vercel serverless function: commits an admin-edited data/products.json
// straight to GitHub, which triggers Vercel's normal auto-deploy.
//
// Required environment variables (set in Vercel → Project → Settings →
// Environment Variables — see README.md "Auto-publish setup"):
//   GITHUB_TOKEN         a GitHub token with write access to the repo
//   GITHUB_OWNER         e.g. "TOC-Site"
//   GITHUB_REPO          e.g. "FullyDosedWeb"
//   GITHUB_BRANCH        the branch Vercel deploys from
//   ADMIN_PASSWORD_HASH  sha256 hex of the admin password (same value
//                        embedded as PW_HASH in admin.html)
"use strict";
var crypto = require("crypto");

var FILE_PATH = "data/products.json";

module.exports = async function (req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  var missing = ["GITHUB_TOKEN", "GITHUB_OWNER", "GITHUB_REPO", "GITHUB_BRANCH", "ADMIN_PASSWORD_HASH"].filter(function (k) {
    return !process.env[k];
  });
  if (missing.length) {
    res.status(500).json({ error: "Auto-publish isn't configured on the server yet. Missing: " + missing.join(", ") + ". See README.md." });
    return;
  }

  var body = req.body || {};
  var password = body.password, data = body.data;

  var hash = crypto.createHash("sha256").update(String(password || "")).digest("hex");
  if (hash !== process.env.ADMIN_PASSWORD_HASH) {
    res.status(401).json({ error: "Incorrect password." });
    return;
  }

  if (!data || typeof data !== "object" || !data.products || !data.range || typeof data.status !== "string") {
    res.status(400).json({ error: "Payload doesn't look like a valid products.json (missing products/range/status)." });
    return;
  }

  var owner = process.env.GITHUB_OWNER, repo = process.env.GITHUB_REPO, branch = process.env.GITHUB_BRANCH, token = process.env.GITHUB_TOKEN;
  var apiBase = "https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + FILE_PATH;
  var ghHeaders = {
    Authorization: "Bearer " + token,
    "User-Agent": "fullydosed-admin-publish",
    Accept: "application/vnd.github+json"
  };

  try {
    var getResp = await fetch(apiBase + "?ref=" + encodeURIComponent(branch), { headers: ghHeaders });
    if (!getResp.ok) {
      var getErr = await getResp.text();
      var hint = getResp.status === 404
        ? " Tried " + owner + "/" + repo + " on branch '" + branch + "' for " + FILE_PATH + ". Check the Vercel env vars GITHUB_OWNER, GITHUB_REPO and GITHUB_BRANCH, that the branch contains " + FILE_PATH + ", and that the token can access the repo."
        : getResp.status === 401 ? " The GitHub token is invalid or expired." : "";
      res.status(502).json({ error: "Could not read the current file from GitHub (" + getResp.status + ")." + hint, detail: getErr });
      return;
    }
    var current = await getResp.json();
    var content = Buffer.from(JSON.stringify(data, null, 2) + "\n", "utf8").toString("base64");

    var putResp = await fetch(apiBase, {
      method: "PUT",
      headers: Object.assign({ "Content-Type": "application/json" }, ghHeaders),
      body: JSON.stringify({
        message: "Publish product data via admin panel",
        content: content,
        sha: current.sha,
        branch: branch
      })
    });
    var putJson = await putResp.json();
    if (!putResp.ok) {
      var friendly = putResp.status === 409
        ? "Someone else published a change since you loaded the admin panel. Click ‘Reset to published’, redo your edits, and publish again."
        : (putJson && putJson.message) || "GitHub rejected the commit.";
      res.status(putResp.status).json({ error: friendly, detail: putJson });
      return;
    }
    res.status(200).json({ ok: true, commit: putJson.commit && putJson.commit.sha });
  } catch (e) {
    res.status(500).json({ error: "Unexpected error publishing: " + e.message });
  }
};
