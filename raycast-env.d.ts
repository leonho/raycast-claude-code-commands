/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {
  /** Terminal App - Which terminal app to use for running Claude */
  "terminalApp": "ghostty" | "iterm" | "terminal" | "warp"
}

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Preferences accessible in the `run-claude` command */
  export type RunClaude = ExtensionPreferences & {}
  /** Preferences accessible in the `add-project` command */
  export type AddProject = ExtensionPreferences & {}
}

declare namespace Arguments {
  /** Arguments passed to the `run-claude` command */
  export type RunClaude = {}
  /** Arguments passed to the `add-project` command */
  export type AddProject = {}
}

