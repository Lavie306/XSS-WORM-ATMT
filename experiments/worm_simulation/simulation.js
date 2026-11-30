/* Mô hình trạng thái độc lập: không dùng cookie, storage, network hay Elgg. */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const SOURCE_ID = "student_one";
  const NODE_RADIUS = 32;
  const ACCOUNTS = Object.freeze([
    { id: "lab_admin", x: 380, y: 55 },
    { id: "student_one", x: 130, y: 160 },
    { id: "student_two", x: 380, y: 160 },
    { id: "reviewer", x: 630, y: 160 },
    { id: "observer", x: 380, y: 275 }
  ]);
  const MODES = Object.freeze({
    baseline: {
      initialMarker: true,
      allowsTransition: true,
      explanation: "Baseline: dữ liệu giả định được lưu và được trình duyệt diễn giải như mã. Một lượt xem hồ sơ đã đánh dấu có thể đánh dấu người xem và hồ sơ của họ trong mô hình.",
      blockedReason: ""
    },
    sanitization: {
      initialMarker: false,
      allowsTransition: false,
      explanation: "Input Sanitization: dấu hiệu giả định bị loại khỏi dữ liệu trước khi lưu; lượt xem không có đầu vào dẫn tới thực thi.",
      blockedReason: "dấu hiệu đã bị loại trước khi lưu"
    },
    encoding: {
      initialMarker: true,
      allowsTransition: false,
      explanation: "Output Encoding: dữ liệu có thể còn trong kho lưu trữ nhưng được biểu diễn như văn bản trong HTML response; trình duyệt không diễn giải thành mã.",
      blockedReason: "dữ liệu được mã hóa đầu ra thành văn bản"
    },
    csp: {
      initialMarker: true,
      allowsTransition: false,
      explanation: "Content Security Policy: giả định chính sách phù hợp đã chặn thực thi JavaScript tại trình duyệt. CSP là lớp bổ sung, phụ thuộc chính sách và cách triển khai.",
      blockedReason: "CSP giả định đã chặn thực thi"
    },
    combined: {
      initialMarker: false,
      allowsTransition: false,
      explanation: "Kết hợp: sanitization loại dấu hiệu trước khi lưu, output encoding bảo vệ HTML response, CSP hạn chế thực thi nếu một lớp bị bỏ sót.",
      blockedReason: "các lớp phòng thủ giả định đã ngắt chuỗi sự kiện"
    }
  });
  const LABELS = Object.freeze({
    affected: "Đã ảnh hưởng giả lập",
    unaffected: "Chưa ảnh hưởng",
    source: "Nguồn dữ liệu giả lập"
  });
  const elements = {
    mode: document.getElementById("mode"),
    viewer: document.getElementById("viewer"),
    profile: document.getElementById("profile"),
    step: document.getElementById("step"),
    reset: document.getElementById("reset"),
    explanation: document.getElementById("mode-explanation"),
    affectedCount: document.getElementById("affected-count"),
    unaffectedCount: document.getElementById("unaffected-count"),
    markedCount: document.getElementById("marked-count"),
    viewCount: document.getElementById("view-count"),
    accounts: document.getElementById("accounts"),
    events: document.getElementById("events"),
    nodes: document.getElementById("nodes"),
    edges: document.getElementById("edges")
  };
  let state;

  /** Tạo một phần tử DOM và gán nội dung an toàn qua textContent. */
  function makeElement(tag, className, value) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = value;
    return element;
  }

  /** Tạo một phần tử SVG trong namespace SVG. */
  function makeSvgElement(tag, attributes) {
    const element = document.createElementNS(SVG_NS, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, String(value)));
    return element;
  }

  /** Lấy tài khoản giả lập theo mã định danh cố định. */
  function findAccount(id) {
    return ACCOUNTS.find((account) => account.id === id);
  }

  /** Thêm một sự kiện giải thích vào bộ nhớ của trang. */
  function record(message) {
    state.events.push(message);
  }

  /** Khởi tạo lại toàn bộ trạng thái khi đổi chế độ hoặc nhấn đặt lại. */
  function resetState() {
    const mode = MODES[elements.mode.value];
    elements.viewer.value = "student_two";
    elements.profile.value = SOURCE_ID;
    state = {
      affectedUsers: new Set(),
      markedProfiles: new Set(mode.initialMarker ? [SOURCE_ID] : []),
      views: [],
      events: []
    };
    record(mode.initialMarker
      ? "Khởi tạo: hồ sơ student_one mang dấu hiệu giả lập; chưa có người xem nào bị ảnh hưởng."
      : "Khởi tạo: dấu hiệu giả lập bị loại trước khi lưu; chưa có người xem nào bị ảnh hưởng.");
    render();
  }

  /** Mô phỏng đúng một lượt xem hồ sơ bằng cách đổi các cờ trạng thái. */
  function performView(viewerId, profileId) {
    const viewer = findAccount(viewerId);
    const profile = findAccount(profileId);
    const mode = MODES[elements.mode.value];
    let outcome = "blocked";

    if (!viewer || !profile) {
      record("Lượt xem không hợp lệ: tài khoản không thuộc mô hình.");
      render();
      return;
    }
    if (viewer.id === profile.id) {
      record(`${viewer.id} chọn xem chính hồ sơ của mình; mô hình không ghi nhận một cạnh lan truyền.`);
      render();
      return;
    }

    if (!state.markedProfiles.has(profile.id)) {
      record(`${viewer.id} xem ${profile.id}: hồ sơ không mang dấu hiệu giả lập, trạng thái giữ nguyên.`);
    } else if (!mode.allowsTransition) {
      record(`${viewer.id} xem ${profile.id}: không chuyển trạng thái vì ${mode.blockedReason}.`);
    } else if (state.affectedUsers.has(viewer.id)) {
      record(`${viewer.id} xem ${profile.id}: người xem đã được đánh dấu từ lượt trước.`);
    } else {
      state.affectedUsers.add(viewer.id);
      state.markedProfiles.add(viewer.id);
      outcome = "transition";
      record(`${viewer.id} xem ${profile.id}: đánh dấu người xem và hồ sơ của họ trong bộ nhớ. Không có mã hay request được sao chép.`);
    }

    state.views.push({ viewerId: viewer.id, profileId: profile.id, outcome });
    render();
  }

  /** Gán lựa chọn tài khoản vào một select có sẵn. */
  function populateSelect(select) {
    select.replaceChildren(...ACCOUNTS.map((account) => {
      const option = document.createElement("option");
      option.value = account.id;
      option.textContent = account.id;
      return option;
    }));
  }

  /** Trả về tên trạng thái hiển thị của một tài khoản. */
  function getStatus(id) {
    if (state.affectedUsers.has(id)) return "affected";
    if (state.markedProfiles.has(id)) return "source";
    return "unaffected";
  }

  /** Vẽ một tài khoản giả lập trên sơ đồ SVG. */
  function renderNode(account) {
    const status = getStatus(account.id);
    const group = makeSvgElement("g", { class: `node ${status}` });
    const circle = makeSvgElement("circle", { cx: account.x, cy: account.y, r: NODE_RADIUS });
    const label = makeSvgElement("text", { x: account.x, y: account.y + NODE_RADIUS + 22 });
    label.textContent = account.id;
    group.append(circle, label);
    return group;
  }

  /** Vẽ một cạnh biểu thị lượt xem đã mô phỏng. */
  function renderEdge(view) {
    const source = findAccount(view.profileId);
    const target = findAccount(view.viewerId);
    const distanceX = target.x - source.x;
    const distanceY = target.y - source.y;
    const length = Math.hypot(distanceX, distanceY);
    const offsetX = (distanceX / length) * NODE_RADIUS;
    const offsetY = (distanceY / length) * NODE_RADIUS;
    return makeSvgElement("line", {
      class: `edge ${view.outcome}`,
      x1: source.x + offsetX,
      y1: source.y + offsetY,
      x2: target.x - offsetX,
      y2: target.y - offsetY
    });
  }

  /** Vẽ toàn bộ số liệu, sơ đồ, danh sách và nhật ký. */
  function render() {
    const mode = MODES[elements.mode.value];
    elements.explanation.textContent = mode.explanation;
    elements.affectedCount.textContent = String(state.affectedUsers.size);
    elements.unaffectedCount.textContent = String(ACCOUNTS.length - state.affectedUsers.size);
    elements.markedCount.textContent = String(state.markedProfiles.size);
    elements.viewCount.textContent = String(state.views.length);
    elements.nodes.replaceChildren(...ACCOUNTS.map(renderNode));
    elements.edges.replaceChildren(...state.views.map(renderEdge));
    elements.accounts.replaceChildren(...ACCOUNTS.map((account) => {
      const status = getStatus(account.id);
      const row = makeElement("div", "account", "");
      const name = makeElement("strong", "", account.id);
      const detail = makeElement("span", `status ${status}`, LABELS[status]);
      row.append(name, detail);
      return row;
    }));
    elements.events.replaceChildren(...state.events.map((message) => makeElement("li", "", message)));
  }

  /** Đọc lựa chọn hiện tại và thực hiện một lượt xem. */
  function handleStep() {
    performView(elements.viewer.value, elements.profile.value);
  }

  /** Thực hiện một lượt xem gợi ý từ thuộc tính dữ liệu cố định của nút. */
  function handlePreset(event) {
    const viewerId = event.currentTarget.dataset.viewer;
    const profileId = event.currentTarget.dataset.profile;
    elements.viewer.value = viewerId;
    elements.profile.value = profileId;
    performView(viewerId, profileId);
  }

  populateSelect(elements.viewer);
  populateSelect(elements.profile);
  elements.mode.addEventListener("change", resetState);
  elements.step.addEventListener("click", handleStep);
  elements.reset.addEventListener("click", resetState);
  document.querySelectorAll(".presets button").forEach((button) => button.addEventListener("click", handlePreset));
  resetState();
})();
