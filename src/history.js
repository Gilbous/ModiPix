(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ModiPixHistory = api;
  }
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  class History {
    constructor(limit) {
      this.limit = limit || 30;
      this.past = [];
      this.future = [];
      this.present = null;
    }

    push(state) {
      if (this.present !== null) {
        this.past.push(this.present);
        if (this.past.length > this.limit) {
          this.past.shift();
        }
      }
      this.present = state;
      this.future = [];
      return this.present;
    }

    undo() {
      if (this.past.length === 0) return null;
      this.future.push(this.present);
      this.present = this.past.pop();
      return this.present;
    }

    redo() {
      if (this.future.length === 0) return null;
      this.past.push(this.present);
      this.present = this.future.pop();
      return this.present;
    }

    canUndo() {
      return this.past.length > 0;
    }

    canRedo() {
      return this.future.length > 0;
    }

    reset(state) {
      this.past = [];
      this.future = [];
      this.present = state === undefined ? null : state;
    }
  }

  return History;
});
