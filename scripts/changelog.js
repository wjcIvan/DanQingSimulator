#!/usr/bin/env node
/**
 * 更新日志生成器（零依赖）
 *
 * 只收录符合规范的提交：<type>(<scope>): <subject>
 *   type: feat | fix | perf | refactor | test | docs | chore | style | build | ci | revert
 * 不符合规范的提交不会出现在日志中。
 *
 * 用法：node scripts/changelog.js
 * 同时生成 CHANGELOG.md 与页面使用的 changelog-data.js。
 */
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const FILE = path.join(ROOT, "CHANGELOG.md");
const DATA_FILE = path.join(ROOT, "changelog-data.js");

const TYPE_TITLES = {
    feat: "新增",
    fix: "修复",
    perf: "性能",
    refactor: "重构",
    test: "测试",
    docs: "文档",
    revert: "回退",
    chore: "其他",
    style: "其他",
    build: "其他",
    ci: "其他"
};
const COMMIT_RE = /^([a-zA-Z]+)(?:\(([^)]+)\))?!?:\s*(.+)$/;

function git(args) {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

function readCommits() {
    const raw = git(["log", "--no-merges", "--date=short", "--pretty=format:%h%x1f%ad%x1f%s%x1e"]);
    return raw
        .split("\x1e")
        .map(chunk => chunk.trim())
        .filter(Boolean)
        .map(chunk => {
            const [hash, date, subject] = chunk.split("\x1f");
            return { hash, date, subject };
        });
}

function collectEntries(commits) {
    return commits.flatMap(commit => {
        const match = commit.subject.match(COMMIT_RE);
        if (!match) return [];
        const type = match[1].toLowerCase();
        if (!TYPE_TITLES[type]) return [];
        return [{
            date: commit.date,
            type,
            scope: match[2] || "",
            subject: match[3],
            hash: commit.hash
        }];
    });
}

function renderMarkdown(entries) {
    const lines = entries.map(entry => {
        const scope = entry.scope ? `(${entry.scope})` : "";
        return `- ${entry.date} ${TYPE_TITLES[entry.type]}${scope}：${entry.subject} (${entry.hash})`;
    });
    return lines.length ? lines.join("\n") : "暂无符合规范的提交。";
}

const entries = collectEntries(readCommits());

fs.writeFileSync(FILE, [
    "# 更新日志",
    "",
    "仅收录符合 `<type>(<scope>): <subject>` 规范的提交。",
    "",
    renderMarkdown(entries),
    ""
].join("\n"), "utf8");

// 页面内展示用的数据文件。
fs.writeFileSync(DATA_FILE, [
    "// 由 scripts/changelog.js 生成，请勿手动修改。",
    `window.CHANGELOG_ENTRIES = ${JSON.stringify(entries, null, 4)};`,
    ""
].join("\n"), "utf8");

console.log("CHANGELOG.md 与 changelog-data.js 已更新");