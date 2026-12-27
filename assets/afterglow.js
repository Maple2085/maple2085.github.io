(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  document.documentElement.classList.add("js");

  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".site-nav");
  const closeMenu = () => {
    if (!nav?.classList.contains("menu-open")) return;
    nav.classList.remove("menu-open");
    menu?.setAttribute("aria-expanded", "false");
    menu?.setAttribute("aria-label", "打开导航菜单");
  };
  menu?.addEventListener("click", () => {
    const open = !nav.classList.contains("menu-open");
    nav.classList.toggle("menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "关闭导航菜单" : "打开导航菜单");
  });
  nav
    ?.querySelectorAll(".nav-link")
    .forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  const year = document.querySelector("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  // Reveal each chapter once; reduced-motion users get the complete page immediately.
  const reveals = document.querySelectorAll(".reveal");
  if (!reduced && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in-view");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.13, rootMargin: "0px 0px -36px 0px" },
    );
    reveals.forEach((element) => revealObserver.observe(element));
  } else reveals.forEach((element) => element.classList.add("in-view"));

  // A single SVG thread is drawn in step with the page's vertical progress.
  const main = document.querySelector(".site-main");
  const thread = document.querySelector(".thread-progress");
  const bead = document.querySelector(".thread-bead");
  const meter = document.querySelector(".scroll-meter > span");
  let frame = 0;
  const updateProgress = () => {
    frame = 0;
    if (!main) return;
    const maxScroll = Math.max(1, main.offsetHeight - innerHeight);
    const value = Math.max(
      0,
      Math.min(1, (scrollY - main.offsetTop) / maxScroll),
    );
    if (thread) thread.style.strokeDashoffset = String(1 - value);
    if (meter) meter.style.width = `${value * 100}%`;
    if (thread && bead) {
      const point = thread.getPointAtLength(thread.getTotalLength() * value);
      bead.setAttribute("cx", point.x.toFixed(2));
      bead.setAttribute("cy", point.y.toFixed(2));
    }
  };
  const requestProgress = () => {
    if (!frame) frame = requestAnimationFrame(updateProgress);
  };
  addEventListener("scroll", requestProgress, { passive: true });
  addEventListener("resize", requestProgress, { passive: true });
  requestProgress();

  // Ambient pointer light: decor only, never replaces the real cursor.
  const aura = document.querySelector(".pointer-aura");
  if (aura && finePointer && !reduced) {
    let pointerFrame = 0;
    addEventListener(
      "pointermove",
      (event) => {
        if (pointerFrame) cancelAnimationFrame(pointerFrame);
        pointerFrame = requestAnimationFrame(() => {
          aura.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
          document.body.classList.add("pointer-active");
        });
      },
      { passive: true },
    );
    document.documentElement.addEventListener("pointerleave", () =>
      document.body.classList.remove("pointer-active"),
    );
  }

  // Small geometric tilts keep cards tactile while the larger page stays stable.
  if (finePointer && !reduced) {
    document.querySelectorAll("[data-tilt]").forEach((card) => {
      let tiltFrame = 0;
      card.addEventListener(
        "pointermove",
        (event) => {
          if (tiltFrame) cancelAnimationFrame(tiltFrame);
          tiltFrame = requestAnimationFrame(() => {
            const rect = card.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width - 0.5;
            const y = (event.clientY - rect.top) / rect.height - 0.5;
            card.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
            card.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
          });
        },
        { passive: true },
      );
      card.addEventListener(
        "pointerleave",
        () => {
          if (tiltFrame) cancelAnimationFrame(tiltFrame);
          card.style.setProperty("--rx", "0deg");
          card.style.setProperty("--ry", "0deg");
        },
        { passive: true },
      );
    });
  }

  // Populate the home journal excerpt from the same source as the archive.
  const homeNotes = document.querySelector("#home-notes");
  if (homeNotes && location.protocol !== "file:") {
    fetch("./posts/posts.json")
      .then((response) => {
        if (!response.ok) throw new Error("Post index unavailable");
        return response.json();
      })
      .then((posts) => {
        const fragment = document.createDocumentFragment();
        posts.slice(0, 3).forEach((post, index) => {
          if (!/^[\w-]+$/.test(post.id)) return;
          const link = document.createElement("a");
          link.className = "note-entry reveal";
          link.href = `./posts/${post.id}.html`;
          link.style.transitionDelay = `${index * 90}ms`;
          const date = document.createElement("span");
          date.className = "note-date mono";
          date.textContent = (post.date || "").replaceAll("-", " / ");
          const content = document.createElement("span");
          content.className = "note-content";
          const tag = document.createElement("span");
          tag.className = "note-tag";
          tag.textContent = (post.tags || []).join(" · ");
          const title = document.createElement("span");
          title.className = "note-title";
          title.textContent = post.title;
          const summary = document.createElement("span");
          summary.className = "note-summary";
          summary.textContent = post.summary || "";
          content.append(tag, title, summary);
          const arrow = document.createElement("span");
          arrow.className = "note-arrow";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "↗";
          link.append(date, content, arrow);
          fragment.append(link);
        });
        if (!fragment.childNodes.length) return;
        homeNotes.replaceChildren(fragment);
        if (!reduced && "IntersectionObserver" in window)
          homeNotes
            .querySelectorAll(".reveal")
            .forEach((element) => revealObserverForDynamic(element));
        else
          homeNotes
            .querySelectorAll(".reveal")
            .forEach((element) => element.classList.add("in-view"));
        requestProgress();
      })
      .catch(() => {});
  }
  function revealObserverForDynamic(element) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        element.classList.add("in-view");
        observer.disconnect();
      },
      { threshold: 0.08 },
    );
    observer.observe(element);
  }

  // Filter tags on the dedicated archive pages, with no unsafe HTML insertion.
  const catalog = document.querySelector(".catalog");
  if (catalog) {
    const group = catalog.dataset.group;
    const filters = document.querySelector(".filters");
    const make = (tag, text, className = "") => {
      const node = document.createElement(tag);
      node.textContent = text;
      node.className = className;
      return node;
    };
    function render(records) {
      const safe = records.filter((item) => /^[\w-]+$/.test(item.id));
      catalog.replaceChildren();
      const tags = [
        "全部",
        ...new Set(safe.flatMap((item) => item.tags || [])),
      ];
      filters.replaceChildren();
      const buttons = tags.map((tag, index) => {
        const button = make("button", tag);
        button.type = "button";
        button.setAttribute("aria-pressed", String(index === 0));
        button.addEventListener("click", () => {
          buttons.forEach((candidate) =>
            candidate.setAttribute(
              "aria-pressed",
              String(candidate === button),
            ),
          );
          catalog.querySelectorAll(".entry").forEach((card, cardIndex) => {
            card.hidden =
              tag !== "全部" && !(safe[cardIndex].tags || []).includes(tag);
          });
        });
        filters.append(button);
        return button;
      });
      safe.forEach((item, index) => {
        const card = make("article", "", "entry");
        card.style.animationDelay = `${index * 80}ms`;
        const mainLink = make("a", "", "entry-main");
        mainLink.href = `${group}/${item.id}.html`;
        const visual = make(
          "div",
          item.id.startsWith("xiaomi")
            ? "mi"
            : item.id === "txt-splitter"
              ? "Aa"
              : "¶",
          "stamp",
        );
        visual.setAttribute("aria-hidden", "true");
        const intro = make("div", "", "intro");
        const meta = make(
          "small",
          [item.date, ...(item.tags || [])].filter(Boolean).join(" / "),
          "kicker",
        );
        intro.append(
          meta,
          make("h2", item.title),
          make("p", item.summary || ""),
        );
        mainLink.append(visual, intro, make("span", "↗", "arr"));
        card.append(mainLink);
        if (item.links?.length) {
          const quick = make("div", "", "quick");
          item.links.forEach(([label, href]) => {
            if (!/^(https:\/\/|posts\/)/.test(href)) return;
            const link = make("a", label);
            link.href = href;
            if (/^https:\/\//.test(href)) {
              link.target = "_blank";
              link.rel = "noopener noreferrer";
            }
            quick.append(link);
          });
          if (quick.childNodes.length) card.append(quick);
        }
        catalog.append(card);
      });
    }
    const fallback = [...catalog.querySelectorAll(".entry-main")].map(
      (link) => ({
        id: link
          .getAttribute("href")
          .split("/")
          .pop()
          .replace(/\.html$/, ""),
        title: link.querySelector("h2")?.textContent || link.textContent.trim(),
        tags: [],
        summary: "",
      }),
    );
    if (location.protocol === "file:") render(fallback);
    else
      fetch(`${group}/${group}.json`)
        .then((response) => {
          if (!response.ok) throw new Error("Archive index unavailable");
          return response.json();
        })
        .then(render)
        .catch(() => render(fallback));
  }

  if (document.querySelector("#timer")) {
    const label = document.querySelector("#timer");
    const source =
      new URLSearchParams(location.search).get("from") || location.pathname;
    document.querySelector("#path").textContent = source;
    let seconds = 10;
    const tick = () => {
      label.textContent = `${seconds} 秒后返回主页。`;
      if (seconds-- <= 0) location.replace("index.html");
    };
    tick();
    const clock = setInterval(tick, 1000);
    document.querySelector("#cancel")?.addEventListener("click", (event) => {
      clearInterval(clock);
      label.textContent = "已取消自动跳转。";
      event.currentTarget.hidden = true;
    });
  }
})();
