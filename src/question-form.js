/*
 * Stips++ — a step of our own in Stips's "ask a question" form (page side).
 *
 * Stips asks in three steps: the title and details, the tags, the picture.
 * For someone who has the question reward (1,250 flowers) there is one more
 * after the first: how the question will look (question-step.js draws it).
 *
 * Stips's form keeps its own steps as they are. While ours shows, the form is
 * still on its first step: the bar's button and back arrow call the form's
 * own goToNextStep and goToPreviousStep, and we answer them for our step:
 *
 *   first step -> ("שליחה", the text is fine) -> our step -> ("שליחה") -> tags
 *   tags -> (back) -> our step -> (back) -> first step
 *
 * The look chosen is kept on the form and handed to page-hook.js when Stips
 * saves the new question, which puts it in front of the details.
 *
 * An anonymous question has no look (question-format.js says why), so the
 * step is passed over. If anything here fails, Stips's own step is taken.
 *
 * Events: stx:qstep { open, title, text, look } -> the content side
 *         stx:qstep { anon, had }               -> passed over (had: a look was chosen)
 *         stx:qstep-look { look }               <- what is chosen now
 *         stx:qstep-next                        <- its "continue" button
 *
 * <html data-stx-qstep="1"> (set by question-step.js): the step is wanted.
 *
 * Editing a question of yours (Stips's own "עריכה"): question-step.js adds a
 * line for the look to the edit form, and what is chosen there goes out when
 * the form is saved.
 *         stx:qedit { open, id, uid, title }    -> the edit form opened or closed
 *         stx:qedit-look { id, look }           <- a look chosen there (null: none)
 */
(function (root) {
  'use strict';
  if (root.StipsAskForm || typeof document === 'undefined') return;

  let form = null; // the form our step is open in
  let pending = null; // the look of the question being saved: { look, at }

  const wanted = () => document.documentElement.getAttribute('data-stx-qstep') === '1';
  const tell = (type, detail) => root.dispatchEvent(new CustomEvent(type, { detail: JSON.stringify(detail) }));
  const step = (f) => (f.stepsManager && f.stepsManager.getCurrentStep ? f.stepsManager.getCurrentStep() : null);
  const inZone = (fn) => (root.StipsLive && root.StipsLive.inZone ? root.StipsLive.inZone(fn) : fn());

  function show(f, on) {
    f.__stxStep = on;
    form = on ? f : null;
    const v = (f.myForm && f.myForm.value) || {};
    tell('stx:qstep', { open: on, title: String(v.q || ''), text: String(v.textContent || ''), look: f.__stxLook || null });
  }

  function patch(proto) {
    if (!proto || proto.__stxForm || typeof proto.goToNextStep !== 'function' || typeof proto.goToPreviousStep !== 'function' || typeof proto.saveItemInDb !== 'function') return;
    Object.defineProperty(proto, '__stxForm', { value: true });
    const next = proto.goToNextStep;
    const prev = proto.goToPreviousStep;
    const save = proto.saveItemInDb;

    proto.goToNextStep = function () {
      try {
        const s = step(this);
        if (s && s.index === 0) {
          if (this.__stxStep) show(this, false);
          else if (wanted() && this.anonFlg) {
            if (this.myForm.valid) tell('stx:qstep', { anon: true, had: !!this.__stxLook });
          } else if (wanted() && !this.componentBlocked) {
            this.markFormControlsAsDirty(this.myForm);
            if (this.myForm.valid) return show(this, true);
          }
        }
      } catch (e) {
        // Stips's own step
      }
      return next.apply(this, arguments);
    };

    proto.goToPreviousStep = function () {
      let was = null;
      try {
        was = step(this);
        if (this.__stxStep) return show(this, false);
      } catch (e) {
        was = null;
      }
      const r = prev.apply(this, arguments);
      try {
        const s = step(this);
        if (was && was.index === 1 && s && s.index === 0 && wanted() && !this.anonFlg) show(this, true);
      } catch (e) {
        // back on Stips's first step
      }
      return r;
    };

    proto.saveItemInDb = function () {
      pending = this.__stxLook && !this.anonFlg ? { look: this.__stxLook, at: Date.now() } : null;
      return save.apply(this, arguments);
    };

    const gone = proto.ngOnDestroy;
    proto.ngOnDestroy = function () {
      if (form === this) form = null;
      return gone ? gone.apply(this, arguments) : undefined;
    };
  }

  // ------------------------------------------- the edit form of an item ---

  let editing = null; // the item whose edit form is open
  let edited = null; // the look of the question being saved from it: { id, look, at }

  /** The question an item editor holds, if a look may go with it: { id, uid, title }. */
  function askIn(c) {
    const it = c.item;
    const o = it && it.objType === 'ask' && it.omniObject;
    if (!o || !o.data || !o.data.id) return null;
    const p = (o.extra && o.extra.item_profile) || {};
    if (o.data.anonflg || o.data.super_anonflg || p.anonflg) return null;
    return { id: Number(o.data.id), uid: Number(p.userid) || 0, title: String(o.data.q || '') };
  }
  function edit(c, on) {
    if (!on && !c.__stxEdit) return;
    c.__stxEdit = on;
    c.__stxLook = undefined;
    const q = askIn(c);
    if (on) editing = c;
    else if (editing === c) editing = null;
    if (q) tell('stx:qedit', Object.assign({ open: on }, q));
  }

  function patchEditor(proto) {
    if (!proto || proto.__stxEditor || typeof proto.setView !== 'function' || typeof proto.saveInDb !== 'function') return;
    Object.defineProperty(proto, '__stxEditor', { value: true });
    const view = proto.setView;
    const save = proto.saveInDb;
    const gone = proto.ngOnDestroy;
    proto.setView = function (name) {
      const r = view.apply(this, arguments);
      try {
        if (name === 'edit' || this.__stxEdit) edit(this, name === 'edit');
      } catch (e) {
        // the edit form without our line
      }
      return r;
    };
    proto.saveInDb = function (o) {
      edited = null;
      try {
        const q = this.__stxEdit && !(o && o.restore) && this.__stxLook !== undefined ? askIn(this) : null;
        if (q) edited = { id: q.id, look: this.__stxLook, at: Date.now() };
      } catch (e) {
        // saved with the look it has
      }
      return save.apply(this, arguments);
    };
    proto.ngOnDestroy = function () {
      try {
        edit(this, false);
      } catch (e) {
        // it is going away anyway
      }
      return gone ? gone.apply(this, arguments) : undefined;
    };
  }

  // Each one's constructor sets a name nothing else uses.
  function trap(name, fn) {
    try {
      Object.defineProperty(Object.prototype, name, {
        configurable: true,
        set(v) {
          Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true });
          try {
            fn(Object.getPrototypeOf(this));
          } catch (e) {
            // the form works as before
          }
        },
      });
    } catch (e) {
      // can't watch: the form works as before
    }
  }
  trap('questionMinLength', patch);
  trap('itemsEditConfig', patchEditor);

  root.addEventListener('stx:qstep-look', (e) => {
    try {
      if (form) form.__stxLook = JSON.parse(String(e.detail)).look || null;
    } catch (err) {
      // ignore
    }
  });
  root.addEventListener('stx:qstep-next', () => {
    if (form) inZone(() => form && form.goToNextStep());
  });

  root.addEventListener('stx:qedit-look', (e) => {
    try {
      const d = JSON.parse(String(e.detail));
      const q = editing && askIn(editing);
      if (q && q.id === Number(d.id)) editing.__stxLook = d.look || null;
    } catch (err) {
      // ignore
    }
  });

  root.StipsAskForm = {
    /** The look chosen for this question in its edit form, being saved now (once; undefined: not touched). */
    takeEdit(id) {
      const p = edited;
      if (!p || p.id !== Number(id)) return undefined;
      edited = null;
      return Date.now() - p.at < 60e3 ? p.look : undefined;
    },
    /** The look for the question being saved now (once). */
    takeLook() {
      const p = pending;
      pending = null;
      return p && Date.now() - p.at < 60e3 ? p.look : null;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
