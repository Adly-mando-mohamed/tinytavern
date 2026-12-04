package com.virkill.tinytavern.termuxollama

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TermuxOllamaModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TermuxOllama")

    AsyncFunction("getStatus") {
      val context = appContext.reactContext ?: throw Exception("Android context is unavailable.")
      val installed = try {
        context.packageManager.getPackageInfo(TERMUX_PACKAGE, 0)
        true
      } catch (_: PackageManager.NameNotFoundException) {
        false
      }
      val permissionGranted = ContextCompat.checkSelfPermission(
        context,
        RUN_COMMAND_PERMISSION
      ) == PackageManager.PERMISSION_GRANTED

      mapOf(
        "installed" to installed,
        "permissionGranted" to permissionGranted
      )
    }

    AsyncFunction("openTermux") {
      val context = appContext.reactContext ?: throw Exception("Android context is unavailable.")
      val launchIntent = context.packageManager.getLaunchIntentForPackage(TERMUX_PACKAGE)
        ?: throw Exception("Termux is not installed.")
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(launchIntent)
    }

    AsyncFunction("openPermissionSettings") {
      val context = appContext.reactContext ?: throw Exception("Android context is unavailable.")
      val intent = Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${context.packageName}")
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("startOllama") {
      sendTermuxCommand(START_SCRIPT)
    }

    AsyncFunction("stopOllama") {
      sendTermuxCommand(STOP_SCRIPT)
    }
  }

  private fun sendTermuxCommand(script: String) {
    val context = appContext.reactContext ?: throw Exception("Android context is unavailable.")
    val installed = try {
      context.packageManager.getPackageInfo(TERMUX_PACKAGE, 0)
      true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }
    if (!installed) throw Exception("Termux is not installed.")

    val permission = ContextCompat.checkSelfPermission(context, RUN_COMMAND_PERMISSION)
    if (permission != PackageManager.PERMISSION_GRANTED) {
      throw Exception("TinyTavern needs the 'Run commands in Termux environment' permission.")
    }

    val intent = Intent(RUN_COMMAND_ACTION).apply {
      setClassName(TERMUX_PACKAGE, RUN_COMMAND_SERVICE)
      putExtra(RUN_COMMAND_PATH, TERMUX_BASH)
      putExtra(RUN_COMMAND_ARGUMENTS, arrayOf("-lc", script))
      putExtra(RUN_COMMAND_WORKDIR, TERMUX_HOME)
      putExtra(RUN_COMMAND_BACKGROUND, true)
      putExtra("com.termux.execute.command_label", "TinyTavern Ollama")
    }

    try {
      context.startService(intent)
    } catch (error: SecurityException) {
      throw Exception("Termux rejected the command. Check its allow-external-apps setting and TinyTavern permission.")
    } catch (error: Exception) {
      throw Exception("Could not send the command to Termux: ${error.message}")
    }
  }

  companion object {
    private const val TERMUX_PACKAGE = "com.termux"
    private const val RUN_COMMAND_PERMISSION = "com.termux.permission.RUN_COMMAND"
    private const val RUN_COMMAND_ACTION = "com.termux.RUN_COMMAND"
    private const val RUN_COMMAND_SERVICE = "com.termux.app.RunCommandService"
    private const val RUN_COMMAND_PATH = "com.termux.RUN_COMMAND_PATH"
    private const val RUN_COMMAND_ARGUMENTS = "com.termux.RUN_COMMAND_ARGUMENTS"
    private const val RUN_COMMAND_WORKDIR = "com.termux.RUN_COMMAND_WORKDIR"
    private const val RUN_COMMAND_BACKGROUND = "com.termux.RUN_COMMAND_BACKGROUND"
    private const val TERMUX_HOME = "/data/data/com.termux/files/home"
    private const val TERMUX_BASH = "/data/data/com.termux/files/usr/bin/bash"

    private val START_SCRIPT = """
      set -eu
      state_dir="${'HOME/.local/state/tinytavern"
      mkdir -p "$state_dir"
      pid_file="$state_dir/ollama.pid"
      if [ -s "$pid_file" ]; then
        old_pid="$(cat "$pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }HOME/.local/state/tinytavern"
      mkdir -p "${'state_dir"
      pid_file="$state_dir/ollama.pid"
      if [ -s "$pid_file" ]; then
        old_pid="$(cat "$pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }state_dir"
      pid_file="${'state_dir/ollama.pid"
      if [ -s "$pid_file" ]; then
        old_pid="$(cat "$pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }state_dir/ollama.pid"
      if [ -s "${'pid_file" ]; then
        old_pid="$(cat "$pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }pid_file" ]; then
        old_pid="${'(cat "$pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }(cat "${'pid_file" 2>/dev/null || true)"
        case "$old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }pid_file" 2>/dev/null || true)"
        case "${'old_pid" in
          ''|*[!0-9]*) rm -f "$pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }old_pid" in
          ''|*[!0-9]*) rm -f "${'pid_file" ;;
          *)
            old_cmd="$(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }pid_file" ;;
          *)
            old_cmd="${'(ps -p "$old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }(ps -p "${'old_pid" -o args= 2>/dev/null || true)"
            case "$old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }old_pid" -o args= 2>/dev/null || true)"
            case "${'old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "$pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }old_cmd" in
              *ollama*serve*) exit 0 ;;
              *) rm -f "${'pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="$PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }pid_file" ;;
            esac
            ;;
        esac
      fi
      if pgrep -f '[o]llama serve' >/dev/null 2>&1; then
        exit 0
      fi
      ollama_bin="${'PREFIX/bin/ollama"
      if [ ! -x "$ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }PREFIX/bin/ollama"
      if [ ! -x "${'ollama_bin" ]; then
        ollama_bin="$(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }ollama_bin" ]; then
        ollama_bin="${'(command -v ollama || true)"
      fi
      if [ -z "$ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }(command -v ollama || true)"
      fi
      if [ -z "${'ollama_bin" ] || [ ! -x "$ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }ollama_bin" ] || [ ! -x "${'ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "$$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }ollama_bin" ]; then
        echo "Ollama executable was not found in Termux." >&2
        exit 127
      fi
      echo "${'$" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }${'" > "$pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }" > "${'pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "$ollama_bin" serve
    }pid_file"
      export OLLAMA_HOST="127.0.0.1:11434"
      exec "${'ollama_bin" serve
    }ollama_bin" serve
    """.trimIndent()

    private val STOP_SCRIPT = """
      set -eu
      pid_file="${'HOME/.local/state/tinytavern/ollama.pid"
      if [ ! -s "$pid_file" ]; then
        exit 0
      fi
      pid="$(cat "$pid_file" 2>/dev/null || true)"
      case "$pid" in
        ''|*[!0-9]*) rm -f "$pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }HOME/.local/state/tinytavern/ollama.pid"
      if [ ! -s "${'pid_file" ]; then
        exit 0
      fi
      pid="$(cat "$pid_file" 2>/dev/null || true)"
      case "$pid" in
        ''|*[!0-9]*) rm -f "$pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid_file" ]; then
        exit 0
      fi
      pid="${'(cat "$pid_file" 2>/dev/null || true)"
      case "$pid" in
        ''|*[!0-9]*) rm -f "$pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }(cat "${'pid_file" 2>/dev/null || true)"
      case "$pid" in
        ''|*[!0-9]*) rm -f "$pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid_file" 2>/dev/null || true)"
      case "${'pid" in
        ''|*[!0-9]*) rm -f "$pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid" in
        ''|*[!0-9]*) rm -f "${'pid_file"; exit 0 ;;
      esac
      command_line="$(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid_file"; exit 0 ;;
      esac
      command_line="${'(ps -p "$pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }(ps -p "${'pid" -o args= 2>/dev/null || true)"
      case "$command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid" -o args= 2>/dev/null || true)"
      case "${'command_line" in
        *ollama*serve*) kill "$pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }command_line" in
        *ollama*serve*) kill "${'pid" 2>/dev/null || true ;;
      esac
      rm -f "$pid_file"
    }pid" 2>/dev/null || true ;;
      esac
      rm -f "${'pid_file"
    }pid_file"
    """.trimIndent()
  }
}
