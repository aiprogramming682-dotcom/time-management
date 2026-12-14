(() => {
  "use strict";

  const STORAGE_KEYS = {
    tasks: "yawmi.tasks.v1",
    theme: "yawmi.theme",
    location: "yawmi.location",
    audio: "yawmi.audio"
  };
  const PRAYERS = [
    { key: "Fajr", name: "الفجر" },
    { key: "Dhuhr", name: "الظهر" },
    { key: "Asr", name: "العصر" },
    { key: "Maghrib", name: "المغرب" },
    { key: "Isha", name: "العشاء" }
  ];
  const CATEGORIES = { work: "عمل", study: "دراسة", personal: "شخصي", worship: "عبادات" };
  const PRIORITIES = { high: "عالية", medium: "متوسطة", low: "منخفضة" };
  const state = {
    tasks: loadTasks(),
    statusFilter: "all",
    categoryFilter: "all",
    search: "",
    editingTaskId: null,
    location: loadLocation(),
    prayerTimes: null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo",
    nextPrayer: null,
    audioEnabled: false,
    alertedPrayerKey: null,
    lastLocationDate: null
  };

  const elements = {
    todayLabel: document.getElementById("today-label"),
    themeToggle: document.getElementById("theme-toggle"),
    addTask: document.getElementById("add-task-button"),
    taskDialog: document.getElementById("task-dialog"),
    taskForm: document.getElementById("task-form"),
    taskDialogTitle: document.getElementById("task-dialog-title"),
    taskTitle: document.getElementById("task-title-input"),
    taskCategory: document.getElementById("task-category-input"),
    taskPriority: document.getElementById("task-priority-input"),
    taskTime: document.getElementById("task-time-input"),
    taskList: document.getElementById("task-list"),
    taskTemplate: document.getElementById("task-template"),
    taskSearch: document.getElementById("task-search"),
    categoryFilter: document.getElementById("category-filter"),
    taskCount: document.getElementById("task-count"),
    allCount: document.getElementById("all-count"),
    pendingCount: document.getElementById("pending-count"),
    completedCount: document.getElementById("completed-count"),
    progressSummary: document.getElementById("progress-summary"),
    progressPercent: document.getElementById("progress-percent"),
    progressFill: document.getElementById("progress-fill"),
    progressTrack: document.getElementById("progress-track"),
    progressMessage: document.getElementById("progress-message"),
    prayerList: document.getElementById("prayer-list"),
    prayerNote: document.getElementById("prayer-note"),
    locationLabel: document.getElementById("location-label"),
    nextPrayerName: document.getElementById("next-prayer-name"),
    countdown: document.getElementById("countdown"),
    refreshPrayers: document.getElementById("refresh-prayers"),
    locationDialog: document.getElementById("location-dialog"),
    locationForm: document.getElementById("location-form"),
    cityInput: document.getElementById("city-input"),
    countryInput: document.getElementById("country-input"),
    locationFeedback: document.getElementById("location-feedback"),
    useLocation: document.getElementById("use-location"),
    locationSettings: document.getElementById("location-settings"),
    audio: document.getElementById("adhan-audio"),
    adhanSelect: document.getElementById("adhan-select"),
    testAdhan: document.getElementById("test-adhan"),
    enableAudio: document.getElementById("enable-audio"),
    audioStatus: document.getElementById("audio-status"),
    muteToggle: document.getElementById("mute-toggle"),
    volumeSlider: document.getElementById("volume-slider"),
    volumeValue: document.getElementById("volume-value"),
    prayerAlert: document.getElementById("prayer-alert"),
    alertPrayerName: document.getElementById("alert-prayer-name"),
    dismissAlert: document.getElementById("dismiss-alert"),
    toastRegion: document.getElementById("toast-region")
  };

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      console.error(`تعذر قراءة الإعداد ${key} من التخزين المحلي.`, error);
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`تعذر حفظ الإعداد ${key} في التخزين المحلي.`, error);
      showToast("تعذر حفظ التغييرات على هذا الجهاز.", true);
      return false;
    }
  }

  function localDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function loadTasks() {
    const saved = readStorage(STORAGE_KEYS.tasks, []);
    if (!Array.isArray(saved)) {
      console.error("بيانات المهام المحفوظة ليست بصيغة صحيحة.");
      return [];
    }
    return saved.filter((task) => task && typeof task.title === "string").map((task) => ({
      id: typeof task.id === "string" ? task.id : createId(),
      title: task.title,
      category: Object.prototype.hasOwnProperty.call(CATEGORIES, task.category) ? task.category : "personal",
      priority: Object.prototype.hasOwnProperty.call(PRIORITIES, task.priority) ? task.priority : "medium",
      dueTime: typeof task.dueTime === "string" ? task.dueTime : "",
      completed: Boolean(task.completed),
      date: typeof task.date === "string" ? task.date : localDateKey()
    }));
  }

  function loadLocation() {
    const saved = readStorage(STORAGE_KEYS.location, null);
    if (saved && typeof saved.city === "string" && typeof saved.country === "string") {
      return {
        city: saved.city,
        country: saved.country,
        latitude: Number.isFinite(saved.latitude) ? saved.latitude : null,
        longitude: Number.isFinite(saved.longitude) ? saved.longitude : null,
        label: typeof saved.label === "string" ? saved.label : `${saved.city}، ${saved.country}`
      };
    }
    return { city: "Cairo", country: "Egypt", latitude: null, longitude: null, label: "القاهرة، مصر" };
  }

  function applyTheme(theme) {
    const nextTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = nextTheme;
    elements.themeToggle.setAttribute("aria-label", nextTheme === "dark" ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن");
    document.querySelector('meta[name="theme-color"]').content = nextTheme === "dark" ? "#111b19" : "#f5f7f4";
  }

  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.textContent = message;
    elements.toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 4200);
  }

  function formatArabicNumber(value) {
    return new Intl.NumberFormat("ar-EG").format(value);
  }

  function formatDueTime(time) {
    if (!time) return "";
    const [hour, minute] = time.split(":").map(Number);
    const date = new Date(Date.UTC(2020, 0, 1, hour, minute));
    return new Intl.DateTimeFormat("ar-EG", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC"
    }).format(date);
  }

  function getTodayTasks() {
    const today = localDateKey();
    return state.tasks.filter((task) => task.date === today);
  }

  function persistTasks() {
    writeStorage(STORAGE_KEYS.tasks, state.tasks);
  }

  function renderTasks() {
    const todayTasks = getTodayTasks();
    const completed = todayTasks.filter((task) => task.completed).length;
    const pending = todayTasks.length - completed;
    elements.taskCount.textContent = formatArabicNumber(todayTasks.length);
    elements.allCount.textContent = formatArabicNumber(todayTasks.length);
    elements.pendingCount.textContent = formatArabicNumber(pending);
    elements.completedCount.textContent = formatArabicNumber(completed);

    const percent = todayTasks.length ? Math.round((completed / todayTasks.length) * 100) : 0;
    elements.progressSummary.textContent = `${formatArabicNumber(completed)} من ${formatArabicNumber(todayTasks.length)} مهام مكتملة`;
    elements.progressPercent.textContent = `${formatArabicNumber(percent)}٪`;
    elements.progressFill.style.width = `${percent}%`;
    elements.progressTrack.setAttribute("aria-valuenow", String(percent));
    elements.progressMessage.textContent = percent === 100 && todayTasks.length
      ? "أحسنت! أنجزت كل مهام اليوم."
      : todayTasks.length
        ? "استمر، كل خطوة صغيرة تصنع فرقًا."
        : "كل إنجاز صغير يقرّبك من هدفك.";

    const query = state.search.trim().toLocaleLowerCase("ar");
    const filtered = todayTasks.filter((task) => {
      const matchesStatus = state.statusFilter === "all"
        || (state.statusFilter === "completed" && task.completed)
        || (state.statusFilter === "pending" && !task.completed);
      const matchesCategory = state.categoryFilter === "all" || task.category === state.categoryFilter;
      const matchesSearch = !query || task.title.toLocaleLowerCase("ar").includes(query);
      return matchesStatus && matchesCategory && matchesSearch;
    });

    elements.taskList.replaceChildren();
    if (!filtered.length) {
      const isEmptyDay = todayTasks.length === 0;
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const icon = document.createElement("div");
      icon.className = "empty-icon";
      icon.textContent = isEmptyDay ? "✦" : "⌕";
      const title = document.createElement("h3");
      title.textContent = isEmptyDay ? "يومك يبدأ بخطوة" : "لا توجد مهام مطابقة";
      const detail = document.createElement("p");
      detail.textContent = isEmptyDay
        ? "أضف أول مهمة واجعل خطتك واضحة."
        : "جرّب تغيير البحث أو خيارات التصفية.";
      empty.append(icon, title, detail);
      elements.taskList.append(empty);
      return;
    }

    for (const task of filtered) {
      const fragment = elements.taskTemplate.content.cloneNode(true);
      const card = fragment.querySelector(".task-card");
      card.dataset.taskId = task.id;
      card.classList.toggle("is-completed", task.completed);
      const checkButton = card.querySelector(".task-check");
      checkButton.setAttribute("aria-label", task.completed ? "إلغاء إكمال المهمة" : "تحديد المهمة كمكتملة");
      card.querySelector(".task-title").textContent = task.title;

      const priority = card.querySelector(".priority-badge");
      priority.textContent = PRIORITIES[task.priority];
      priority.classList.add(`priority-${task.priority}`);

      const category = card.querySelector(".category-badge");
      category.textContent = CATEGORIES[task.category];
      const due = card.querySelector(".task-due");
      due.textContent = formatDueTime(task.dueTime);
      due.hidden = !task.dueTime;
      elements.taskList.append(fragment);
    }
  }

  function openTaskDialog(task = null) {
    state.editingTaskId = task ? task.id : null;
    elements.taskDialogTitle.textContent = task ? "تعديل المهمة" : "أضف مهمة جديدة";
    elements.taskTitle.value = task ? task.title : "";
    elements.taskCategory.value = task ? task.category : "work";
    elements.taskPriority.value = task ? task.priority : "medium";
    elements.taskTime.value = task ? task.dueTime : "";
    elements.taskDialog.showModal();
    window.setTimeout(() => elements.taskTitle.focus(), 0);
  }

  function saveTask(event) {
    event.preventDefault();
    const title = elements.taskTitle.value.trim();
    if (!title) {
      elements.taskTitle.setCustomValidity("يرجى كتابة عنوان المهمة.");
      elements.taskTitle.reportValidity();
      elements.taskTitle.setCustomValidity("");
      return;
    }
    const taskData = {
      title,
      category: elements.taskCategory.value,
      priority: elements.taskPriority.value,
      dueTime: elements.taskTime.value
    };
    if (state.editingTaskId) {
      state.tasks = state.tasks.map((task) => task.id === state.editingTaskId ? { ...task, ...taskData } : task);
      showToast("تم تحديث المهمة.");
    } else {
      state.tasks.unshift({
        id: createId(),
        ...taskData,
        completed: false,
        date: localDateKey()
      });
      showToast("أُضيفت المهمة إلى خطتك.");
    }
    persistTasks();
    renderTasks();
    elements.taskDialog.close();
  }

  function handleTaskAction(event) {
    const card = event.target.closest(".task-card");
    if (!card) return;
    const task = state.tasks.find((item) => item.id === card.dataset.taskId);
    if (!task) return;
    if (event.target.closest(".task-check")) {
      task.completed = !task.completed;
      persistTasks();
      renderTasks();
    } else if (event.target.closest(".edit-task")) {
      openTaskDialog(task);
    } else if (event.target.closest(".delete-task")) {
      state.tasks = state.tasks.filter((item) => item.id !== task.id);
      persistTasks();
      renderTasks();
      showToast("تم حذف المهمة.");
    }
  }

  function applyLocation(location) {
    state.location = location;
    writeStorage(STORAGE_KEYS.location, location);
    elements.locationLabel.textContent = location.label;
    elements.cityInput.value = location.city;
    elements.countryInput.value = location.country;
    fetchPrayerTimes();
  }

  function getDateInTimezone(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function getTimezoneParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    let hour = Number(values.hour);
    if (hour === 24) hour = 0;
    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
      hour,
      minute: Number(values.minute),
      second: Number(values.second)
    };
  }

  function zonedDateTimeToDate(dateKey, time, timeZone) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    const targetAsUTC = Date.UTC(year, month - 1, day, hour, minute, 0);
    let candidate = targetAsUTC;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const local = getTimezoneParts(new Date(candidate), timeZone);
      const localAsUTC = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
      const offset = localAsUTC - candidate;
      const next = targetAsUTC - offset;
      if (next === candidate) break;
      candidate = next;
    }
    return new Date(candidate);
  }

  function prayerTimestamp(prayerKey, dateKey) {
    const rawTime = state.prayerTimes && state.prayerTimes[prayerKey];
    if (typeof rawTime !== "string") return null;
    const match = rawTime.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return null;
    return zonedDateTimeToDate(dateKey, `${match[1].padStart(2, "0")}:${match[2]}`, state.timezone);
  }

  function getPrayerDateKey(date, offsetDays) {
    const [year, month, day] = date.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + offsetDays));
    return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
  }

  function formatPrayerTime(time) {
    const match = typeof time === "string" ? time.match(/^(\d{1,2}):(\d{2})/) : null;
    if (!match) return "--:--";
    const date = new Date(Date.UTC(2020, 0, 1, Number(match[1]), Number(match[2])));
    return new Intl.DateTimeFormat("ar-EG", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC"
    }).format(date);
  }

  function renderPrayerRows(activeKey = null, passedKeys = new Set()) {
    elements.prayerList.replaceChildren();
    for (const prayer of PRAYERS) {
      const row = document.createElement("div");
      row.className = "prayer-row";
      if (prayer.key === activeKey) row.classList.add("active");
      if (passedKeys.has(prayer.key)) row.classList.add("passed");
      const name = document.createElement("span");
      name.className = "prayer-row-name";
      const dot = document.createElement("span");
      dot.className = "prayer-row-dot";
      const nameText = document.createElement("span");
      nameText.textContent = prayer.name;
      name.append(dot, nameText);
      const time = document.createElement("span");
      time.className = "prayer-row-time";
      time.textContent = formatPrayerTime(state.prayerTimes && state.prayerTimes[prayer.key]);
      row.append(name, time);
      elements.prayerList.append(row);
    }
  }

  async function fetchPrayerTimes() {
    elements.refreshPrayers.classList.add("is-loading");
    elements.locationLabel.textContent = state.location.label;
    try {
      const now = new Date();
      let endpoint;
      if (Number.isFinite(state.location.latitude) && Number.isFinite(state.location.longitude)) {
        endpoint = new URL("https://api.aladhan.com/v1/timings");
        endpoint.search = new URLSearchParams({
          latitude: String(state.location.latitude),
          longitude: String(state.location.longitude),
          method: "5",
          date: getDateInTimezone(now, state.timezone)
        }).toString();
      } else {
        endpoint = new URL("https://api.aladhan.com/v1/timingsByCity");
        endpoint.search = new URLSearchParams({
          city: state.location.city,
          country: state.location.country,
          method: "5"
        }).toString();
      }

      const response = await fetch(endpoint.toString(), { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`تعذر الاتصال بخدمة المواقيت (HTTP ${response.status}).`);
      const payload = await response.json();
      if (payload.code !== 200 || !payload.data || !payload.data.timings) {
        throw new Error("لم تُرجع خدمة المواقيت بيانات صالحة لهذا الموقع.");
      }
      const timings = payload.data.timings;
      const missing = PRAYERS.filter((prayer) => !timings[prayer.key]).map((prayer) => prayer.name);
      if (missing.length) throw new Error(`بيانات المواقيت غير مكتملة: ${missing.join("، ")}.`);
      state.prayerTimes = timings;
      state.timezone = payload.data.meta && payload.data.meta.timezone
        ? payload.data.meta.timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo";
      state.lastLocationDate = getDateInTimezone(new Date(), state.timezone);
      updatePrayerCountdown();
      elements.prayerNote.textContent = `المواقيت بتوقيت ${state.location.label}.`;
    } catch (error) {
      console.error("تعذر تحميل مواقيت الصلاة.", error);
      elements.prayerNote.textContent = "تحقق من اتصال الإنترنت وحاول تحديث المواقيت.";
      if (!state.prayerTimes) {
        elements.prayerList.replaceChildren();
        const errorMessage = document.createElement("div");
        errorMessage.className = "prayer-error";
        errorMessage.textContent = "تعذر تحميل المواقيت الآن. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.";
        elements.prayerList.append(errorMessage);
        elements.nextPrayerName.textContent = "غير متاحة";
        elements.countdown.textContent = "--:--:--";
      } else {
        showToast("تعذر تحديث المواقيت؛ نعرض آخر بيانات تم تحميلها.", true);
      }
    } finally {
      elements.refreshPrayers.classList.remove("is-loading");
    }
  }

  function findNextPrayer(now = new Date()) {
    if (!state.prayerTimes) return null;
    const today = getDateInTimezone(now, state.timezone);
    const timedPrayers = PRAYERS.map((prayer) => ({
      ...prayer,
      timestamp: prayerTimestamp(prayer.key, today)
    })).filter((prayer) => prayer.timestamp);
    const upcoming = timedPrayers.find((prayer) => prayer.timestamp > now);
    if (upcoming) return { ...upcoming, dateKey: today };
    const tomorrow = getPrayerDateKey(today, 1);
    const fajr = PRAYERS[0];
    const timestamp = prayerTimestamp(fajr.key, tomorrow);
    return timestamp ? { ...fajr, timestamp, dateKey: tomorrow } : null;
  }

  function updatePrayerCountdown() {
    if (!state.prayerTimes) return;
    const now = new Date();
    const dateInLocation = getDateInTimezone(now, state.timezone);
    if (state.lastLocationDate && dateInLocation !== state.lastLocationDate) {
      fetchPrayerTimes();
      return;
    }
    state.lastLocationDate = dateInLocation;
    const next = findNextPrayer(now);
    if (!next) return;
    state.nextPrayer = next;
    elements.nextPrayerName.textContent = next.name;

    const secondsLeft = Math.max(0, Math.floor((next.timestamp.getTime() - now.getTime()) / 1000));
    const hours = Math.floor(secondsLeft / 3600);
    const minutes = Math.floor((secondsLeft % 3600) / 60);
    const seconds = secondsLeft % 60;
    elements.countdown.textContent = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");

    const passed = new Set();
    if (next.dateKey === dateInLocation) {
      const nextIndex = PRAYERS.findIndex((prayer) => prayer.key === next.key);
      PRAYERS.slice(0, nextIndex).forEach((prayer) => passed.add(prayer.key));
    } else {
      PRAYERS.forEach((prayer) => passed.add(prayer.key));
    }
    renderPrayerRows(next.key, passed);
    checkPrayerAlert(now);
  }

  function checkPrayerAlert(now) {
    const currentMinute = Math.floor(now.getTime() / 60000);
    const today = getDateInTimezone(now, state.timezone);
    for (const prayer of PRAYERS) {
      const timestamp = prayerTimestamp(prayer.key, today);
      if (!timestamp || Math.floor(timestamp.getTime() / 60000) !== currentMinute) continue;
      const alertKey = `${today}-${prayer.key}`;
      if (state.alertedPrayerKey === alertKey) return;
      state.alertedPrayerKey = alertKey;
      showPrayerAlert({ ...prayer, timestamp, dateKey: today });
      return;
    }
  }

  function showPrayerAlert(prayer) {
    elements.alertPrayerName.textContent = `حان وقت ${prayer.name}`;
    if (!elements.prayerAlert.open) elements.prayerAlert.showModal();
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`حان وقت ${prayer.name}`, {
          body: "نسأل الله القبول والطمأنينة.",
          icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22><rect width=%2264%22 height=%2264%22 rx=%2216%22 fill=%22%2326836d%22/><path d=%22M32 12v40M20 52h24M24 28a8 8 0 0116 0v24H24V28z%22 fill=%22none%22 stroke=%22white%22 stroke-width=%224%22/></svg>"
        });
      } catch (error) {
        console.error("تعذر عرض إشعار المتصفح.", error);
      }
    }
    if (state.audioEnabled) playAdhan("التنبيه للصلاة");
  }

  async function playAdhan(context = "الأذان") {
    elements.audio.src = elements.adhanSelect.value;
    elements.audio.volume = Number(elements.volumeSlider.value);
    elements.audio.muted = elements.muteToggle.classList.contains("is-muted");
    try {
      await elements.audio.play();
      elements.audioStatus.textContent = context === "التنبيه للصلاة"
        ? "يُشغّل الأذان الآن."
        : "يُشغّل صوت الأذان.";
    } catch (error) {
      console.error("تعذر تشغيل ملف الأذان.", error);
      elements.audioStatus.textContent = "تعذر تشغيل الصوت. تحقق من اتصالك بالإنترنت أو جرّب صوتًا آخر.";
      showToast("لم نتمكن من تشغيل صوت الأذان. تحقق من اتصال الإنترنت.", true);
    }
  }

  async function enableAudioNotifications() {
    state.audioEnabled = true;
    elements.enableAudio.classList.add("is-enabled");
    elements.enableAudio.querySelector("span").textContent = "تنبيهات الأذان مفعّلة";
    elements.audioStatus.textContent = "التنبيهات مفعّلة ما دامت هذه الصفحة مفتوحة.";

    if ("Notification" in window && Notification.permission === "default") {
      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") elements.audioStatus.textContent = "تم تفعيل الأذان والإشعارات. أبقِ الصفحة مفتوحة.";
        else elements.audioStatus.textContent = "الأذان مفعّل؛ لم يُسمح بإشعارات المتصفح.";
      } catch (error) {
        console.error("تعذر طلب إذن الإشعارات.", error);
        elements.audioStatus.textContent = "الأذان مفعّل؛ تعذر طلب إذن إشعارات المتصفح.";
      }
    } else if (!("Notification" in window)) {
      elements.audioStatus.textContent = "الأذان مفعّل لهذه الصفحة؛ المتصفح لا يدعم إشعارات النظام.";
    }
  }

  function openLocationDialog() {
    elements.locationFeedback.textContent = "";
    elements.cityInput.value = state.location.city;
    elements.countryInput.value = state.location.country;
    elements.locationDialog.showModal();
  }

  function saveManualLocation(event) {
    event.preventDefault();
    const city = elements.cityInput.value.trim();
    const country = elements.countryInput.value.trim();
    if (!city || !country) return;
    const location = { city, country, latitude: null, longitude: null, label: `${city}، ${country}` };
    elements.locationDialog.close();
    applyLocation(location);
  }

  function useGeolocation() {
    elements.locationFeedback.textContent = "";
    if (!navigator.geolocation) {
      elements.locationFeedback.textContent = "خدمة تحديد الموقع غير متاحة في هذا المتصفح.";
      return;
    }
    elements.useLocation.disabled = true;
    elements.useLocation.textContent = "جارٍ تحديد موقعك...";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const location = {
          city: "موقعي الحالي",
          country: "",
          latitude,
          longitude,
          label: "موقعي الحالي"
        };
        state.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Cairo";
        elements.locationDialog.close();
        elements.useLocation.disabled = false;
        elements.useLocation.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-13a7 7 0 1 0-14 0c0 6.8 7 13 7 13Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg> استخدام موقعي الحالي';
        applyLocation(location);
      },
      (error) => {
        console.error("تعذر تحديد الموقع الجغرافي.", error);
        elements.useLocation.disabled = false;
        elements.useLocation.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-13a7 7 0 1 0-14 0c0 6.8 7 13 7 13Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9" r="2.3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg> استخدام موقعي الحالي';
        const message = error.code === error.PERMISSION_DENIED
          ? "لم يُسمح بالوصول إلى موقعك. يمكنك إدخال المدينة يدويًا."
          : error.code === error.TIMEOUT
            ? "استغرق تحديد الموقع وقتًا طويلًا. حاول مجددًا."
            : "تعذر تحديد موقعك. يمكنك إدخال المدينة يدويًا.";
        elements.locationFeedback.textContent = message;
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function setupEventListeners() {
    elements.themeToggle.addEventListener("click", () => {
      const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(theme);
      writeStorage(STORAGE_KEYS.theme, theme);
    });
    elements.addTask.addEventListener("click", () => openTaskDialog());
    elements.taskForm.addEventListener("submit", saveTask);
    elements.taskList.addEventListener("click", handleTaskAction);
    elements.taskSearch.addEventListener("input", (event) => {
      state.search = event.target.value;
      renderTasks();
    });
    elements.categoryFilter.addEventListener("change", (event) => {
      state.categoryFilter = event.target.value;
      renderTasks();
    });
    document.querySelectorAll(".filter-tab").forEach((button) => {
      button.addEventListener("click", () => {
        state.statusFilter = button.dataset.status;
        document.querySelectorAll(".filter-tab").forEach((tab) => {
          const active = tab === button;
          tab.classList.toggle("active", active);
          tab.setAttribute("aria-pressed", String(active));
        });
        renderTasks();
      });
    });
    document.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => button.closest("dialog").close());
    });
    [elements.taskDialog, elements.locationDialog, elements.prayerAlert].forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
    elements.locationSettings.addEventListener("click", openLocationDialog);
    elements.locationForm.addEventListener("submit", saveManualLocation);
    elements.useLocation.addEventListener("click", useGeolocation);
    elements.refreshPrayers.addEventListener("click", fetchPrayerTimes);
    elements.testAdhan.addEventListener("click", () => playAdhan());
    elements.enableAudio.addEventListener("click", enableAudioNotifications);
    elements.dismissAlert.addEventListener("click", () => elements.prayerAlert.close());
    elements.adhanSelect.addEventListener("change", () => {
      elements.audio.pause();
      elements.audio.currentTime = 0;
      writeStorage(STORAGE_KEYS.audio, {
        source: elements.adhanSelect.value,
        volume: Number(elements.volumeSlider.value),
        muted: elements.muteToggle.classList.contains("is-muted")
      });
    });
    elements.volumeSlider.addEventListener("input", () => {
      const volume = Number(elements.volumeSlider.value);
      elements.audio.volume = volume;
      elements.volumeValue.textContent = `${formatArabicNumber(Math.round(volume * 100))}٪`;
      saveAudioSettings();
    });
    elements.muteToggle.addEventListener("click", () => {
      const muted = elements.muteToggle.classList.toggle("is-muted");
      elements.muteToggle.setAttribute("aria-label", muted ? "إلغاء كتم الصوت" : "كتم الصوت");
      elements.muteToggle.title = muted ? "إلغاء كتم الصوت" : "كتم الصوت";
      elements.audio.muted = muted;
      saveAudioSettings();
    });
    elements.audio.addEventListener("error", () => {
      if (!elements.audio.src) return;
      elements.audioStatus.textContent = "تعذر تحميل ملف الصوت. جرّب اختيار مصدر آخر.";
    });
  }

  function saveAudioSettings() {
    writeStorage(STORAGE_KEYS.audio, {
      source: elements.adhanSelect.value,
      volume: Number(elements.volumeSlider.value),
      muted: elements.muteToggle.classList.contains("is-muted")
    });
  }

  function initializeAudioSettings() {
    const saved = readStorage(STORAGE_KEYS.audio, {});
    if (saved && typeof saved === "object") {
      if ([...elements.adhanSelect.options].some((option) => option.value === saved.source)) {
        elements.adhanSelect.value = saved.source;
      }
      if (Number.isFinite(saved.volume)) elements.volumeSlider.value = String(Math.min(1, Math.max(0, saved.volume)));
      if (saved.muted) elements.muteToggle.classList.add("is-muted");
    }
    elements.audio.volume = Number(elements.volumeSlider.value);
    elements.audio.muted = elements.muteToggle.classList.contains("is-muted");
    elements.volumeValue.textContent = `${formatArabicNumber(Math.round(Number(elements.volumeSlider.value) * 100))}٪`;
    elements.muteToggle.setAttribute("aria-label", elements.audio.muted ? "إلغاء كتم الصوت" : "كتم الصوت");
  }

  function initialize() {
    applyTheme(readStorage(STORAGE_KEYS.theme, "light"));
    initializeAudioSettings();
    elements.locationLabel.textContent = state.location.label;
    elements.cityInput.value = state.location.city;
    elements.countryInput.value = state.location.country;
    elements.todayLabel.textContent = new Intl.DateTimeFormat("ar-EG", {
      weekday: "long",
      day: "numeric",
      month: "long"
    }).format(new Date());
    renderTasks();
    setupEventListeners();
    fetchPrayerTimes();
    window.setInterval(updatePrayerCountdown, 1000);
    window.setInterval(() => {
      if (state.prayerTimes) fetchPrayerTimes();
    }, 60 * 60 * 1000);
  }

  initialize();
})();
