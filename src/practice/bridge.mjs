// 실습 전용 출처 안에서만 Worker를 만들고 한 실행이 끝나면 함께 폐기한다.
const runner = new Worker("./runner.mjs", { type: "module" });
runner.onmessage = ({ data }) => parent.postMessage(data, "*");
runner.onerror = (event) =>
  parent.postMessage({ error: event.message || "Python 실행 환경을 열지 못했습니다." }, "*");
window.onmessage = (event) => {
  if (event.source === parent) runner.postMessage(event.data);
};
window.onpagehide = () => runner.terminate();
