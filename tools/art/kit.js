// The add-on's own drawings (backgrounds, frames, borders, patterns, reward pictures), for the feature pictures.
// It is loaded with <script src="kit.js"> and runs draw() of the page when everything is ready.
(() => {
  const S = ['profile-format', 'profile-anim', 'profile-scenes-1', 'profile-scenes-2', 'profile-scenes-3', 'profile-scenes-4', 'profile-scenes-5', 'profile-scenes-6', 'pattern-scenes', 'profile-frames', 'profile-backgrounds', 'profile-stills-1', 'profile-stills-2', 'profile-patterns', 'question-borders', 'question-format', 'rewards-format', 'poll-format', 'rating-format', 'rewards'];
  for (const n of S) document.write('<script src="../../src/' + n + '.js"></' + 'script>');
  document.write('<link rel="stylesheet" href="../../src/rewards.css"><link rel="stylesheet" href="../../src/question-look.css"><link rel="stylesheet" href="../../src/profile-anim.css">');
  const kit = {
    /** <canvas data-bg="115">: a background; the live ones at a given moment. */
    backgrounds() {
      for (const c of document.querySelectorAll('canvas[data-bg]')) {
        c.width = c.clientWidth * 2;
        c.height = c.clientHeight * 2;
        window.StipsProfileAnim.paint(Number(c.dataset.bg), c, Number(c.dataset.t || 7));
      }
    },
    /** data-pattern="8" data-color="5" data-dark="1": a pattern; the live ones are drawn once more a second later. */
    patterns() {
      const P = window.StipsProfilePatterns;
      for (const n of document.querySelectorAll('[data-pattern]')) {
        const { pattern: id, color = 0, level = 2, dark } = n.dataset;
        if (P.isLive(id)) P.live(n, { auto: true }).set(id, color, level, !!dark);
        else n.style.backgroundImage = P.imageOf(id, color, level, !!dark);
      }
    },
    /** data-frame="161": a picture frame. */
    frames() {
      for (const n of document.querySelectorAll('[data-frame]')) n.style.backgroundImage = window.StipsProfileFrames.list.find((f) => f.id === Number(n.dataset.frame)).css;
    },
    /** <i class="stx-qb" data-border="48">: a question's border. */
    borders() {
      for (const n of document.querySelectorAll('[data-border]')) window.StipsQuestionBorders.paint(n, Number(n.dataset.border), Number(n.dataset.scale || 1));
    },
    thumbs() {
      for (const n of document.querySelectorAll('[data-thumb]')) n.appendChild(window.StipsRewards.thumbOf(n.dataset.thumb));
    },
    icons() {
      for (const n of document.querySelectorAll('[data-icon]')) n.appendChild(window.StipsRewards.icon(n.dataset.icon));
    },
  };
  addEventListener('load', () => {
    for (const k of Object.keys(kit)) kit[k]();
    if (window.draw) window.draw();
  });
})();
