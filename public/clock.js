(function () {
  if (customElements.get("tominds-clock")) return;
  class TomindsClock extends HTMLElement {
    connectedCallback() {
      this.setAttribute("role", "status");
      this.setAttribute("aria-live", "polite");
      this._fmt = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        timeZone: "Europe/Rome",
        timeZoneName: "short",
      });
      this._render();
      this._timer = window.setInterval(() => this._render(), 1000);
    }
    disconnectedCallback() {
      if (this._timer) window.clearInterval(this._timer);
    }
    _render() {
      const d = new Date();
      const time = this._fmt.format(d);
      this.textContent = "";
      const globe = document.createElement("span");
      globe.textContent = "Milan, Italy";
      const sep = document.createElement("span");
      sep.textContent = " ";
      const t = document.createElement("time");
      t.dateTime = d.toISOString();
      t.textContent = time;
      this.appendChild(globe);
      this.appendChild(sep);
      this.appendChild(t);
    }
  }
  customElements.define("tominds-clock", TomindsClock);
})();