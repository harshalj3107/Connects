
const $ = id => document.getElementById(id);

const dashboardView = $("dashboardView");
const canvasView = $("canvasView");
const assetsView = $("assetsView");
const sharedView = $("sharedView");
const recentView = $("recentView");

const canvasStage = $("canvasStage");
const canvasObjects = $("canvasObjects");
const canvasViewport = $("canvasViewport");

let currentWorkspace = "Product Design";
let currentView = "dashboard";
let selectedObject = null;
let zoom = 1;
let modalMode = "workspace";
let activity = JSON.parse(localStorage.getItem("cs-activity") || "[]");

let workspaces = JSON.parse(
  localStorage.getItem("cs-workspaces") || "[]"
);

let boards = JSON.parse(
  localStorage.getItem("cs-boards") || "{}"
);

const defaultWorkspaces = [
  {
    name: "Product Design",
    description: "Ideas, moodboards and product references"
  },
  {
    name: "Research Hub",
    description: "Collect articles and useful resources"
  },
  {
    name: "Project Alpha",
    description: "Planning and development workspace"
  }
];

if (!workspaces.length) {
  workspaces = defaultWorkspaces;
  saveWorkspaces();
}

function saveWorkspaces() {
  localStorage.setItem("cs-workspaces", JSON.stringify(workspaces));
  updateStats();
}

function saveBoards() {
  localStorage.setItem("cs-boards", JSON.stringify(boards));
  $("saveStatus").textContent = "● Saved locally";
  updateStats();
}

function getCurrentBoard() {
  if (!boards[currentWorkspace]) {
    boards[currentWorkspace] = [];
  }
  return boards[currentWorkspace];
}

function updateStats() {
  $("workspaceCount").textContent = workspaces.length;

  $("canvasCount").textContent = workspaces.filter(
    workspace => (boards[workspace.name] || []).length > 0
  ).length;

  $("assetCount").textContent = Object.values(boards)
    .flat()
    .filter(object => object.type === "image" || object.type === "link")
    .length;
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2300);
}

function logActivity(message) {
  activity.unshift({
    message,
    time: new Date().toLocaleString()
  });

  activity = activity.slice(0, 30);
  localStorage.setItem("cs-activity", JSON.stringify(activity));
  renderActivity();
}

function renderActivity() {
  const container = $("activityList");
  container.innerHTML = "";

  if (!activity.length) {
    container.innerHTML =
      '<p class="empty-copy">Your recent actions will appear here.</p>';
    return;
  }

  activity.forEach(item => {
    const row = document.createElement("div");
    row.className = "activity-row";
    row.style.padding = "12px 0";
    row.style.borderBottom = "1px solid #272a3c";

    const title = document.createElement("strong");
    title.textContent = item.message;
    title.style.fontSize = "12px";

    const time = document.createElement("p");
    time.textContent = item.time;
    time.style.fontSize = "10px";
    time.style.color = "#9294ab";
    time.style.marginTop = "5px";

    row.append(title, time);
    container.appendChild(row);
  });
}

// Navigation

function showView(view) {
  currentView = view;

  const views = {
    dashboard: dashboardView,
    canvas: canvasView,
    assets: assetsView,
    shared: sharedView,
    recent: recentView
  };

  Object.values(views).forEach(element => {
    element.classList.add("hidden");
  });

  views[view].classList.remove("hidden");

  document.querySelectorAll(".nav-item[data-view]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.view === view
      );
    });

  const titles = {
    dashboard: "Dashboard",
    canvas: currentWorkspace,
    assets: "Asset library",
    shared: "Shared with me",
    recent: "Recent activity"
  };

  $("breadcrumbTitle").textContent = titles[view];
}

document.querySelectorAll(".nav-item[data-view]")
  .forEach(button => {
    button.addEventListener("click", () => {
      showView(button.dataset.view);

      if (button.dataset.view === "assets") renderAssets();
      if (button.dataset.view === "recent") renderActivity();
    });
  });

// Workspace cards

function renderWorkspaces() {
  const grid = $("workspaceGrid");
  grid.innerHTML = "";

  workspaces.forEach((workspace, index) => {
    const card = document.createElement("article");
    card.className = "workspace-card";

    const cover = document.createElement("div");
    cover.className = `workspace-cover ${
      ["cover-purple", "cover-blue", "cover-green"][index % 3]
    }`;

    const coverTitle = document.createElement("span");
    coverTitle.className = "cover-title";
    coverTitle.textContent = workspace.name.toUpperCase();
    cover.appendChild(coverTitle);

    const content = document.createElement("div");
    content.className = "workspace-card-content";

    const titleRow = document.createElement("div");
    titleRow.className = "card-title-row";

    const title = document.createElement("h4");
    title.textContent = workspace.name;

    const dots = document.createElement("button");
    dots.className = "dots-button";
    dots.textContent = "•••";
    dots.addEventListener("click", event => {
      event.stopPropagation();
      showToast("Workspace: " + workspace.name);
    });

    titleRow.append(title, dots);

    const description = document.createElement("p");
    description.textContent = workspace.description || "Your workspace";

    const footer = document.createElement("div");
    footer.className = "card-footer";

    const objectCount = (boards[workspace.name] || []).length;
    footer.innerHTML = `<span>▦ ${objectCount} objects</span><span>Personal</span>`;

    content.append(titleRow, description, footer);
    card.append(cover, content);

    card.addEventListener("click", () => {
      openCanvas(workspace.name);
    });

    grid.appendChild(card);
  });

  updateStats();
}

function openCanvas(name) {
  currentWorkspace = name;
  $("canvasTitle").textContent = name;
  $("breadcrumbTitle").textContent = name;

  showView("canvas");
  zoom = 1;
  updateZoom();

  renderCanvas();
}

// Modal

function openModal(mode) {
  modalMode = mode;

  $("modalTitle").textContent =
    mode === "workspace" ? "Create workspace" : "Create canvas";

  $("newName").value = "";
  $("newDescription").value = "";

  $("modalBackdrop").classList.remove("hidden");
  $("newName").focus();
}

function closeModal() {
  $("modalBackdrop").classList.add("hidden");
}

$("modalClose").addEventListener("click", closeModal);

$("modalBackdrop").addEventListener("click", event => {
  if (event.target === $("modalBackdrop")) closeModal();
});

$("createWorkspaceBtn").addEventListener("click", () => {
  openModal("workspace");
});

$("newCanvasBtn").addEventListener("click", () => {
  openModal("workspace");
});

$("createForm").addEventListener("submit", event => {
  event.preventDefault();

  const name = $("newName").value.trim();
  const description = $("newDescription").value.trim();

  if (!name) return;

  if (workspaces.some(w => w.name.toLowerCase() === name.toLowerCase())) {
    showToast("A workspace with this name already exists");
    return;
  }

  workspaces.push({ name, description });
  saveWorkspaces();
  renderWorkspaces();
  closeModal();

  logActivity("Created workspace: " + name);
  openCanvas(name);
});

// Canvas objects

function createObject(type, x = 100, y = 100, extra = {}) {
  const object = {
    id: crypto.randomUUID(),
    type,
    x,
    y,
    text: extra.text || "",
    color: extra.color || "yellow",
    url: extra.url || "",
    image: extra.image || ""
  };

  getCurrentBoard().push(object);
  saveBoards();
  renderCanvas();

  selectObject(object.id);
  logActivity("Added " + type + " to " + currentWorkspace);

  return object;
}

function addNote() {
  const colors = ["yellow", "pink", "blue", "green"];
  const color = colors[Math.floor(Math.random() * colors.length)];

  createObject("note", 100 + Math.random() * 250,
    100 + Math.random() * 180, {
      color,
      text: "Write your idea here..."
    });
}

function addText() {
  createObject("text", 140, 150, {
    text: "Double-click this text to edit"
  });
}

function addLink() {
  const url = prompt("Enter the website URL:");

  if (!url) return;

  let validUrl;

  try {
    validUrl = new URL(url);
    if (!["http:", "https:"].includes(validUrl.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    showToast("Please enter a valid http or https URL");
    return;
  }

  createObject("link", 200, 160, {
    url: validUrl.href,
    text: validUrl.hostname
  });
}

function renderCanvas() {
  canvasObjects.innerHTML = "";

  const objects = getCurrentBoard();

  objects.forEach(object => {
    const element = document.createElement("div");
    element.className = "canvas-object";

    if (object.type === "note") {
      element.classList.add("note-" + object.color);
    }

    if (object.type === "text") {
      element.classList.add("text-object");
    }

    if (object.type === "link") {
      element.classList.add("link-object");
    }

    element.dataset.id = object.id;
    element.style.left = object.x + "px";
    element.style.top = object.y + "px";

    const top = document.createElement("div");
    top.className = "object-top";

    const label = document.createElement("span");
    label.textContent = {
      note: "STICKY NOTE",
      text: "TEXT",
      image: "IMAGE",
      link: "WEB REFERENCE"
    }[object.type] || "OBJECT";

    const remove = document.createElement("button");
    remove.className = "object-delete";
    remove.textContent = "×";
    remove.title = "Delete object";

    remove.addEventListener("pointerdown", event => {
      event.stopPropagation();
    });

    remove.addEventListener("click", event => {
      event.stopPropagation();
      deleteObject(object.id);
    });

    top.append(label, remove);
    element.appendChild(top);

    if (object.type === "image") {
      const img = document.createElement("img");
      img.className = "canvas-image";
      img.src = object.image;
      img.alt = "Uploaded reference";
      element.appendChild(img);
    } else {
      const textarea = document.createElement("textarea");
      textarea.className = "object-content";
      textarea.value = object.text;
      textarea.placeholder = "Write something...";

      textarea.addEventListener("pointerdown", event => {
        event.stopPropagation();
      });

      textarea.addEventListener("input", () => {
        object.text = textarea.value;
        saveBoards();
      });

      element.appendChild(textarea);
    }

    if (object.type === "link") {
      const link = document.createElement("a");
      link.className = "link-url";
      link.href = object.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = object.url;

      link.addEventListener("pointerdown", event => {
        event.stopPropagation();
      });

      element.appendChild(link);
    }

    element.addEventListener("pointerdown", event => {
      if (event.target.closest("button, textarea, a")) return;
      startDrag(event, object, element);
    });

    element.addEventListener("click", () => {
      selectObject(object.id);
    });

    canvasObjects.appendChild(element);
  });

  $("objectCount").textContent =
    `${objects.length} object${objects.length === 1 ? "" : "s"}`;

  renderAssets();
}

function selectObject(id) {
  selectedObject = id;

  document.querySelectorAll(".canvas-object").forEach(element => {
    element.classList.toggle(
      "selected",
      element.dataset.id === id
    );
  });
}

function deleteObject(id) {
  boards[currentWorkspace] = getCurrentBoard().filter(
    object => object.id !== id
  );

  if (selectedObject === id) selectedObject = null;

  saveBoards();
  renderCanvas();
  logActivity("Deleted an object from " + currentWorkspace);
  showToast("Object deleted");
}

// Drag objects around the canvas

function startDrag(event, object, element) {
  if (event.button !== 0) return;

  event.preventDefault();
  selectObject(object.id);

  const startX = event.clientX;
  const startY = event.clientY;
  const originalX = object.x;
  const originalY = object.y;

  element.setPointerCapture(event.pointerId);

  function move(moveEvent) {
    object.x = Math.max(
      0,
      originalX + (moveEvent.clientX - startX) / zoom
    );

    object.y = Math.max(
      0,
      originalY + (moveEvent.clientY - startY) / zoom
    );

    element.style.left = object.x + "px";
    element.style.top = object.y + "px";
  }

  function finish() {
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", finish);
    element.removeEventListener("pointercancel", finish);
    saveBoards();
  }

  element.addEventListener("pointermove", move);
  element.addEventListener("pointerup", finish);
  element.addEventListener("pointercancel", finish);
}

// Toolbar buttons

$("toolbarNote").addEventListener("click", addNote);
$("toolbarText").addEventListener("click", addText);
$("toolbarLink").addEventListener("click", addLink);

$("deleteSelected").addEventListener("click", () => {
  if (!selectedObject) {
    showToast("Select an object first");
    return;
  }

  deleteObject(selectedObject);
});

$("quickNote").addEventListener("click", () => {
  openCanvas(currentWorkspace);
  addNote();
});

$("quickLink").addEventListener("click", () => {
  openCanvas(currentWorkspace);
  addLink();
});

// Image upload

function openImagePicker() {
  $("imageInput").click();
}

$("toolbarImage").addEventListener("click", openImagePicker);
$("quickImage").addEventListener("click", openImagePicker);
$("assetUploadBtn").addEventListener("click", openImagePicker);

$("imageInput").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file");
    event.target.value = "";
    return;
  }

  // Keep this demo's browser storage manageable.
  if (file.size > 2 * 1024 * 1024) {
    showToast("Choose an image smaller than 2 MB for this demo");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    createObject("image", 180, 150, {
      image: reader.result
    });

    showToast("Image added to canvas");
    event.target.value = "";
  };

  reader.readAsDataURL(file);
});

// Zoom

function updateZoom() {
  canvasStage.style.transform = `scale(${zoom})`;
  $("zoomLevel").textContent = Math.round(zoom * 100) + "%";
}

$("zoomIn").addEventListener("click", () => {
  zoom = Math.min(2, zoom + 0.1);
  updateZoom();
});

$("zoomOut").addEventListener("click", () => {
  zoom = Math.max(0.4, zoom - 0.1);
  updateZoom();
});

$("resetZoom").addEventListener("click", () => {
  zoom = 1;
  updateZoom();
});

canvasViewport.addEventListener("wheel", event => {
  if (!event.ctrlKey) return;

  event.preventDefault();

  zoom = Math.min(
    2,
    Math.max(0.4, zoom + (event.deltaY < 0 ? 0.05 : -0.05))
  );

  updateZoom();
}, { passive: false });

// Dashboard and canvas navigation

$("backDashboard").addEventListener("click", () => {
  showView("dashboard");
  renderWorkspaces();
});

document.querySelectorAll(".workspace-card").forEach(card => {
  card.addEventListener("click", () => {
    openCanvas(card.dataset.workspace);
  });
});

$("viewAllBtn").addEventListener("click", () => {
  showToast("All your workspaces are shown above");
});

// Search

$("globalSearch").addEventListener("input", event => {
  const query = event.target.value.trim().toLowerCase();

  if (!query) {
    document.querySelectorAll(".workspace-card").forEach(card => {
      card.style.display = "";
    });
    return;
  }

  if (currentView !== "dashboard") showView("dashboard");

  document.querySelectorAll(".workspace-card").forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(query)
      ? ""
      : "none";
  });

  const matches = Object.values(boards).flat().filter(object => {
    return (object.text || "").toLowerCase().includes(query) ||
      (object.url || "").toLowerCase().includes(query);
  });

  if (matches.length) {
    $("viewAllBtn").textContent = `${matches.length} content matches`;
  } else {
    $("viewAllBtn").textContent = "View all →";
  }
});

// Asset library

function renderAssets() {
  const grid = $("assetGrid");
  grid.innerHTML = "";

  const assets = Object.values(boards).flat().filter(object =>
    object.type === "image" || object.type === "link"
  );

  if (!assets.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <span>▤</span>
        <h3>Your library is ready</h3>
        <p>Add images or web links to your canvas to collect them here.</p>
      </div>`;
    return;
  }

  assets.forEach(asset => {
    const item = document.createElement("div");
    item.className = "asset-item";

    if (asset.type === "image") {
      const image = document.createElement("img");
      image.src = asset.image;
      image.alt = "Saved image";
      item.appendChild(image);
    } else {
      const link = document.createElement("a");
      link.href = asset.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = asset.url;
      link.style.color = "#b5a2ff";
      link.style.fontSize = "11px";
      item.appendChild(link);
    }

    const name = document.createElement("p");
    name.textContent = asset.type === "image"
      ? "Saved image"
      : "Web reference";

    item.appendChild(name);
    grid.appendChild(item);
  });
}

// Export board as JSON

$("exportBtn").addEventListener("click", () => {
  const data = JSON.stringify({
    workspace: currentWorkspace,
    objects: getCurrentBoard()
  }, null, 2);

  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = currentWorkspace.replace(/\s+/g, "-") + "-board.json";
  link.click();

  URL.revokeObjectURL(url);
  showToast("Board data exported");
});

// Sharing placeholder

$("shareBoardBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    showToast("Page link copied. Online collaboration needs backend setup.");
  } catch {
    showToast("Online sharing will be enabled in the backend stage.");
  }
});

// Other interface controls

$("inviteBtn").addEventListener("click", () => {
  showToast("Team invitations will be connected in the backend stage.");
});

$("settingsBtn").addEventListener("click", () => {
  showToast("Workspace settings are coming in a later stage.");
});

$("notificationBtn").addEventListener("click", () => {
  showToast("No new notifications");
});

$("quickNote").addEventListener("click", () => {
  showView("canvas");
});

$("quickImage").addEventListener("click", () => {
  showView("canvas");
});

$("quickLink").addEventListener("click", () => {
  showView("canvas");
});

// Keyboard shortcuts

document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("globalSearch").focus();
  }

  if (
    (event.key === "Delete" || event.key === "Backspace") &&
    currentView === "canvas" &&
    selectedObject &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    deleteObject(selectedObject);
  }

  if (event.key === "Escape") {
    closeModal();
  }
});

// Initial application setup

renderWorkspaces();
renderActivity();
updateStats();
showView("dashboard");
