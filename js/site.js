const CONTACT_EMAIL = "raghu@cadme.in,neethu@cadme.in";

export function initSite() {
  const toggle = document.querySelector(".nav-toggle");
  const label = toggle?.querySelector(".sr-only");

  const closeMenu = () => {
    document.body.classList.remove("nav-open");
    toggle?.setAttribute("aria-expanded", "false");
    if (label) label.textContent = "Open menu";
  };

  toggle?.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    toggle.setAttribute("aria-expanded", String(open));
    if (label) label.textContent = open ? "Close menu" : "Open menu";
  });

  document.querySelectorAll("#site-nav a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" },
    );
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-in"));
  }

  const navLinks = [...document.querySelectorAll("#site-nav a:not(.btn)")];
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((link) => link.removeAttribute("aria-current"));
          const active = navLinks.find((link) => link.getAttribute("href") === `#${entry.target.id}`);
          if (active) active.setAttribute("aria-current", "true");
        });
      },
      { rootMargin: "-42% 0px -48% 0px", threshold: 0.01 },
    );
    sections.forEach((section) => spy.observe(section));
  }

  const form = document.querySelector("#brief-form");
  const thanks = document.querySelector("#brief-thanks");
  if (!form || !thanks) return;

  const fields = ["name", "email", "interest"];

  const setError = (name, message) => {
    const note = form.querySelector(`[data-error-for="${name}"]`);
    const field = form.elements[name];
    if (note) note.textContent = message;
    if (field) {
      if (message) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    }
  };

  form.addEventListener("input", (event) => {
    const name = event.target?.name;
    if (name) setError(name, "");
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    let valid = true;
    let firstInvalid = null;

    fields.forEach((name) => setError(name, ""));

    if (!data.name?.trim()) {
      setError("name", "Please add your name.");
      valid = false;
      firstInvalid = firstInvalid || form.elements.name;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")) {
      setError("email", "Use a work email like name@company.com.");
      valid = false;
      firstInvalid = firstInvalid || form.elements.email;
    }

    if (!data.interest) {
      setError("interest", "Choose the capability you want to talk about.");
      valid = false;
      firstInvalid = firstInvalid || form.elements.interest;
    }

    if (!valid) {
      firstInvalid?.focus();
      return;
    }

    const brief = {
      name: data.name.trim(),
      email: data.email.trim(),
      organization: data.organization?.trim() || "Not given",
      interest: data.interest,
      message: data.message?.trim() || "Not given",
    };

    if (CONTACT_EMAIL) {
      const body = [
        `Name: ${brief.name}`,
        `Email: ${brief.email}`,
        `Organization: ${brief.organization}`,
        `Interest: ${brief.interest}`,
        "",
        brief.message,
      ].join("\n");
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("CADME brief")}&body=${encodeURIComponent(body)}`;
    }

    thanks.querySelector("[data-thanks-name]").textContent = brief.name;
    thanks.querySelector("[data-thanks-interest]").textContent = brief.interest;
    thanks.querySelector("[data-thanks-org]").textContent = brief.organization;
    thanks.querySelector("[data-thanks-email]").textContent = brief.email;
    thanks.querySelector("[data-thanks-message]").textContent = brief.message;
    form.hidden = true;
    thanks.hidden = false;
    thanks.querySelector("h3")?.focus();
  });

  document.querySelector("#brief-reset")?.addEventListener("click", () => {
    form.reset();
    fields.forEach((name) => setError(name, ""));
    thanks.hidden = true;
    form.hidden = false;
    form.elements.name?.focus();
  });
}
