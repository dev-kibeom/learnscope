import contextlib
import io
import json
import reprlib
import sys
from pyodide.ffi import run_sync
from lesson import pause, stepping


class Output(io.StringIO):
    # 반복 출력으로 관찰 창과 메시지가 무한히 커지지 않게 한다.
    def write(self, value):
        if self.tell() < 8192:
            super().write(value[:8192 - self.tell()])
            if self.tell() == 8192:
                super().write("\n… 출력은 앞 8192자까지 표시합니다.")
        return len(value)


def run(source, bar_name, bar_count):
    output = Output()
    scope = {"__name__": "__main__"}
    pending = {}
    last = None

    def snapshot(values, line, done=False, error=None):
        visible = {k: reprlib.repr(v) for k, v in values.items()
                   if not k.startswith("_") and not callable(v)}
        counts = values.get(bar_name)
        if not (isinstance(counts, list) and len(counts) == bar_count
                and all(type(n) is int and 0 <= n <= 2**53 - 1 for n in counts)):
            counts = None
        return json.dumps(dict(line=line, variables=visible, counts=counts,
                               output=output.getvalue(), done=done, error=error))

    # line은 실행 직전에 오므로 직전 줄이 끝난 뒤의 값과 연결한다.
    def trace(frame, event, arg):
        nonlocal last
        if not stepping():
            sys.settrace(None)
            return None
        if frame.f_code.co_filename != "<실습>":
            return None
        if event in ("line", "return"):
            previous = pending.pop(frame, None)
            if previous:
                last = previous
            if previous and not (event == "return" and frame.f_locals is scope):
                run_sync(pause(snapshot(frame.f_locals, previous)))
            if event == "line":
                last = pending[frame] = frame.f_lineno
        elif event == "exception":
            pending.pop(frame, None)
        return trace

    try:
        code = compile(source, "<실습>", "exec")
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            try:
                if stepping():
                    sys.settrace(trace)
                exec(code, scope)
            finally:
                sys.settrace(None)
    except BaseException as exc:
        line = getattr(exc, "lineno", None)
        tb = exc.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == "<실습>":
                line = tb.tb_lineno
            tb = tb.tb_next
        hints = {SyntaxError: "괄호와 콜론을 확인하세요.", IndentationError: "들여쓰기 깊이를 확인하세요.",
                 NameError: "변수 이름과 대입 순서를 확인하세요.", TypeError: "연산에 쓰인 값의 자료형을 확인하세요.",
                 IndexError: "인덱스는 0부터 시작합니다.", ZeroDivisionError: "나누는 값이 0입니다.",
                 KeyError: "사전에 이 키가 있는지 확인하세요.", ValueError: "입력 값의 범위를 확인하세요."}
        hint = hints.get(type(exc), "표시된 줄의 입력과 연산을 확인하세요.")
        return snapshot(scope, line, True, f"{hint} {type(exc).__name__}: {exc}")
    return snapshot(scope, last if stepping() else None, True)


run
