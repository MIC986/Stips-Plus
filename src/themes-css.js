/* Stips+ — the theme stylesheet.
 *
 * Taken from "Stips Themes" by uribij (https://gitlab.com/Uribij/stips-theme-selector),
 * version 1.1.0, with thanks. Kept as close to the original as possible so later
 * versions of it are easy to bring in: replace everything between the markers.
 *
 * Every rule reads the --st-* variables that themes.js sets for the chosen theme.
 * scope() prefixes each selector with ON, so the default look is never touched.
 */
(function (root) {
  'use strict';
  root.StipsThemeCss = function (scope, ON) {
    // ---- from stips-themes.user.js ----
  const SHARED_CSS = scope(`
  /* ---------- page ---------- */
  & {
    color-scheme: var(--st-scheme);
    scrollbar-color: var(--st-text-faint) transparent;
  }
  &, body, .first-loading-screen {
    background-color: var(--st-bg) !important;
  }
  body, #app-component, .cdk-overlay-container {
    color: var(--st-text) !important;
  }
  .first-loading-screen .image-loader .rect .dot {
    background-color: var(--st-header-text) !important;
  }
  .mat-app-background, .screen-content-container-wrapper,
  .elastic-layer, .in-dialog-view-mode,
  app-messages, app-user-profile, app-item-revisions-dialog, .profile-avatar-card .content,
  .info-message-screen, app-search-navbar.show-search-results .search-navbar-overlay {
    background-color: var(--st-bg) !important;
  }
  .info-message-screen, .how-to-install ol { color: var(--st-text) !important; }
  .how-to-install .small-title { color: var(--st-text-dim) !important; }
  .page-header, .component-closed-msg { color: var(--st-text) !important; }
  .mat-color-secondary-text { color: var(--st-text-dim) !important; }

  /* ---------- header / top bar ---------- */
  .navigation-topbar mat-toolbar, .navigation-topbar .mat-toolbar,
  .navigation-topbar.tabbed .mat-toolbar,
  .app-navbar-spacer, .app-navbar-replace .background,
  .channel-top-unit-navbar-background, .channel-top-unit .navbar-background-animated-fill,
  .mat-toolbar.mat-primary:not(app-profile-photo *):where(:not(.close-modal-toolbar-floating-button)),
  body mat-tab-group.mat-tab-group.toolbar-tab-group .mat-tab-header,
  body mat-tab-group.mat-tab-group.second-navbar-tab-group .mat-tab-header,
  app-messages mat-tab-header, app-notifications mat-toolbar {
    background-color: var(--st-header-bg) !important;
    background-image: none !important;
    color: var(--st-header-text) !important;
  }
  .navigation-topbar mat-toolbar .box.logo.logo-black-yellow { background-color: var(--st-header-bg) !important; }
  .navigation-topbar, .navigation-topbar .mat-button-wrapper, .navigation-topbar mat-icon,
  .navigation-topbar [class^="app-icon-"], .navigation-topbar [class*=" app-icon-"],
  .navigation-topbar .top-navbar-button.login,
  .mat-toolbar.mat-primary:not(app-profile-photo *):where(:not(.close-modal-toolbar-floating-button)),
  .mat-toolbar.mat-primary:not(app-profile-photo *):where(:not(.close-modal-toolbar-floating-button)) mat-icon, .mat-toolbar.mat-primary:not(app-profile-photo *):where(:not(.close-modal-toolbar-floating-button)) a,
  .messages-toolbar .user-nickname, .user-profile-toolbar .send-message-button a,
  body mat-tab-group.mat-tab-group.toolbar-tab-group .mat-tab-label,
  body mat-tab-group.mat-tab-group.second-navbar-tab-group .mat-tab-label,
  app-messages mat-tab-header .mat-tab-label {
    color: var(--st-header-text) !important;
  }
  body mat-tab-group.mat-tab-group.toolbar-tab-group .mat-ink-bar,
  body mat-tab-group.mat-tab-group.second-navbar-tab-group .mat-ink-bar,
  app-messages mat-tab-header .mat-ink-bar {
    background-color: var(--st-header-ink) !important;
  }
  .navigation-topbar .join-buttons-area .top-navbar-button.signup {
    background-color: var(--st-header-text) !important;
    color: var(--st-header-bg) !important;
  }
  /* The logo is a white SVG <img>; repaint it with a mask so it follows header-text. */
  .navigation-topbar .logo-image a {
    display: inline-block !important;
    background-color: var(--st-header-text) !important;
    -webkit-mask: url(/assets/images/stips-logo.svg) center / contain no-repeat;
    mask: url(/assets/images/stips-logo.svg) center / contain no-repeat;
  }
  .navigation-topbar .logo-image a > img[src*="stips-logo"] { opacity: 0 !important; }
  /* Channel pages keep this bar transparent over its own (themed) background strip. */
  .sections-navbar.channel-theme .navigation-topbar mat-toolbar.mat-toolbar { background-color: transparent !important; }

  /* Full-screen panels the site paints with the green brand gradient (white text inside). */
  app-profile-photo, app-blocked-action-dialog, app-safe-filter-protection-dialog {
    background: var(--st-brand-fill) !important;
  }

  /* ---------- side navigation menu ---------- */
  .mat-drawer, .mat-sidenav { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .navigation-menu {
    background: var(--st-header-bg) !important;
    color: var(--st-header-text) !important;
  }
  .navigation-menu ul.navigation-links li a,
  .navigation-menu .top-bar .buttons a,
  .navigation-menu .profile-area .nickname {
    color: var(--st-header-text-dim) !important;
  }
  .navigation-menu .top-bar .buttons { color: var(--st-header-ink) !important; }
  .navigation-menu ul.navigation-links li a.active-link {
    background-color: var(--st-header-hover) !important;
    color: var(--st-header-text) !important;
  }

  /* ---------- search bar ---------- */
  .search-navbar mat-toolbar.mat-toolbar, .search-navbar mat-toolbar.mat-toolbar.mat-primary {
    background-color: var(--st-surface) !important;
    color: var(--st-text) !important;
  }
  .search-navbar .search-navbar-form .search-field input { color: var(--st-text) !important; }
  .search-navbar mat-toolbar.mat-toolbar .close, .search-navbar mat-toolbar.mat-toolbar mat-icon { color: var(--st-text-dim) !important; }
  .sections-navbar .search-plugin .search-area.active,
  .second-navbar .search-area.active {
    background-color: var(--st-surface) !important;
  }
  .sections-navbar .search-plugin .search-area input,
  .second-navbar .search-area input,
  .second-navbar .search-area.active .search-photo-input {
    color: var(--st-text) !important;
  }
  .sections-navbar .search-plugin .search-area .clear-search,
  .second-navbar .search-area .clear-search,
  .second-navbar .search-area .search-button,
  .second-navbar .search-area .search-photo-input,
  .second-navbar .online-now-filter {
    color: var(--st-text-dim) !important;
  }
  .second-navbar .online-now-filter mat-slide-toggle.active { color: var(--st-accent) !important; }

  /* Google custom search results */
  .gsc-control-cse, .gsc-control-cse *, .gsc-webResult.gsc-result, .gsc-results .gsc-imageResult,
  .gsc-above-wrapper-area, .gsc-result-info, .gsc-orderby, .gsc-control-cse .gsc-selected-option-container {
    background-color: transparent !important;
    border-color: var(--st-border) !important;
  }
  .gsc-control-cse, .gs-snippet, .gsc-result-info, .gsc-orderby-label { color: var(--st-text-dim) !important; }
  .gsc-control-cse .gsc-results .gs-title > a, .gs-title, .gs-title * { color: var(--st-link) !important; }
  .gs-visibleUrl, .gs-visibleUrl * { color: var(--st-accent) !important; }
  .gcsc-find-more-on-google, .gcsc-find-more-on-google * { color: var(--st-link) !important; fill: currentColor !important; }
  .gsc-control-cse .gsc-cursor-box :is(.gsc-cursor-page, .gsc-cursor-next-page) { background-color: var(--st-surface) !important; color: var(--st-text) !important; }

  /* ---------- feed: section titles, cards ---------- */
  .feed-container .topic-area .section-title, .items-section .section-title,
  .section-title-lable {
    color: var(--st-text-dim) !important;
  }
  .section-title-line { background-color: var(--st-border) !important; }

  .item-card, .mat-card, mat-card.mat-card.mat-item-card,
  .items-box.theme-vertical, .item-title, .add-item-footer:not(.active), .add-response-area .item-card {
    background-color: var(--st-surface) !important;
    color: var(--st-text) !important;
    box-shadow: var(--st-shadow) !important;
  }
  .page-item-card { color: var(--st-text) !important; box-shadow: var(--st-shadow) !important; }
  .item-card .text-content, .page-item-card .text-content,
  .items-box .item-card .content-container .title-wrapper,
  .badge .circle, ngx-pull-to-refresh ._indicator {
    background-color: var(--st-surface) !important;
  }
  .item-card .text-content, .item-card .topics, .item-editor-card .line, .form-area .line,
  .items-box.theme-vertical .items-box-item, .post-content-form mat-card-actions {
    border-color: var(--st-border) !important;
  }
  .item-card .bottom, .page-item-card .bottom, .items-box .bottom,
  .item-editor-card mat-card-actions.submit-area {
    background-color: var(--st-surface-2) !important;
  }
  .item-card .content, .item-card .content a, .item-card a.content-container,
  .item-card .title, .items-box .item-card .content a, .items-box .title,
  .item-title, .revisions-content .mini-title, .add-response-area .item-card .content a,
  app-item-editor section, .ans-by-question-owner {
    color: var(--st-text) !important;
  }
  .item-card a.content-container:hover, .item-card a.content:hover { color: var(--st-text) !important; }
  /* placeholder behind thumbnails (the photo itself is a background-image on top) */
  .items-box .theme-small-circle-image .item-card .item-image,
  .items-box .theme-small-circle-image .item-card .item-image .img-bg {
    background-color: var(--st-surface-2) !important;
  }
  .items-box .theme-small-circle-image .item-card .item-image-border {
    background-color: var(--st-border) !important;
    border-color: var(--st-border) !important;
  }
  /* pin / comment counters; the site only makes them white where they sit on a photo */
  .info-icons, .info-icons-area { color: var(--st-text-dim) !important; }
  .items-box.theme-two-column-squares .info-icons-area .info-icons { color: #fff !important; }
  .item-card .topics .topic {
    background-color: var(--st-hover) !important;
    color: var(--st-text-dim) !important;
  }
  .item-channel-title { color: var(--st-text-dim) !important; border-color: var(--st-border) !important; }

  /* author line, time, counters */
  app-item-profile .item-profile .name, app-item-profile .item-profile .name a,
  .anonymous-nickname, .profile_link {
    color: var(--st-text-dim) !important;
  }
  app-item-profile .item-profile .time, .item-card .time, .page-item-card .time { color: var(--st-text-dim) !important; }
  .response-count-title, .revision-status,
  .score, .page-item-card .pin-area .pin-count, app-item-editor .pin-count {
    color: var(--st-text-dim) !important;
  }
  .voteIcon.down, .voteIcon.up,
  .page-item-card .pin-area button,
  app-item-editor .actions-area:not(.page-item-card .actions-area), /* the item page's own menu sits on the photo */
  .item-editor-delete-actions-area, .add-response-area .actions-area button.item-actions,
  .add-item-actions .action, .submit-area button.back {
    color: var(--st-text-faint) !important;
  }
  .voteButton.selected .voteIcon.up { color: var(--st-accent) !important; }
  .voteButton.selected .voteIcon.down { color: #e2537a !important; }
  .page-item-card .pin-area.pinned button { color: var(--st-accent) !important; }
  .item-links a, .legal-text a, .confirm-dialog .message a, .info-message-screen .message a,
  .blocked-add-reason a, .admin-feedback .feedback-title a, .table-container table a,
  .item-editor-card mat-card-content .item-links a {
    color: var(--st-link) !important;
  }

  /* answer flower button */
  .ans-flower-button { background-color: var(--st-surface-2) !important; }
  .ans-flower-button:hover { background-color: var(--st-surface-3) !important; }
  .ans-flower-button .send-text { color: var(--st-text-dim) !important; }

  /* Filled accent buttons: the floating "answer" button, chat send, etc. Not the pin
     toggle on question pages, which is also a mat-mini-fab but drawn as a bare icon. */
  .mat-fab.mat-accent, .mat-mini-fab.mat-accent:not(.pin-area button),
  .mat-raised-button.mat-accent, .mat-flat-button.mat-accent {
    background-color: var(--st-accent-2) !important;
    color: var(--st-on-accent) !important;
  }

  /* ---------- editor, tags, photo gallery ---------- */
  .item-editor-card, .post-content-form, .add-item-form-content { color: var(--st-text) !important; }
  .item-tags-area .input-title { color: var(--st-text-dim) !important; }
  .item-tags-area .item-tags-suggestions .tag {
    background-color: var(--st-surface) !important;
    color: var(--st-text) !important;
  }
  .item-tags-area .item-tags-suggestions .tag:hover { background-color: var(--st-surface-2) !important; }
  .ng2-tag-input, .ng2-dropdown-button { border-color: var(--st-border) !important; color: var(--st-text) !important; }
  tag {
    background-color: var(--st-surface-2) !important;
    color: var(--st-text) !important;
  }
  tag:not(:focus):not(.tag--editing):not(:active):not(.readonly):hover { background-color: var(--st-surface-3) !important; }
  tag:not(.readonly):not(.tag--editing):focus, tag:not(.readonly):not(.tag--editing):active {
    background-color: var(--st-accent-2) !important;
    color: var(--st-on-accent) !important;
  }
  tag.tag--editing { background-color: var(--st-surface) !important; border-color: var(--st-border) !important; }
  delete-icon path { fill: currentColor !important; }
  .ng2-tag-input__text-input, .ng2-tag-input input { background-color: transparent !important; color: var(--st-text) !important; }
  .ng2-dropdown-menu, .ng2-menu-item { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .ng2-menu-item:hover, .ng2-dropdown-menu .is-selected { background-color: var(--st-surface-2) !important; }
  .ng2-menu-divider { background-color: var(--st-border) !important; }
  .select-action-area { background-color: var(--st-surface-2) !important; }

  .item-gallery, .item-gallery .selected-count, .item-gallery tags-input .tags input {
    background-color: var(--st-surface) !important;
    color: var(--st-text) !important;
    border-color: var(--st-border) !important;
  }
  .item-gallery .gallery-title { color: var(--st-text-dim) !important; }
  .item-gallery .mini-title { color: var(--st-text-faint) !important; }
  .item-gallery .up-arrow-button { background-color: var(--st-surface-2) !important; color: var(--st-text-dim) !important; }
  .item-gallery .up-arrow-button:hover { background-color: var(--st-surface-3) !important; color: var(--st-text) !important; }
  .item-gallery .no-results-msg { background-color: var(--st-surface-2) !important; color: var(--st-text-dim) !important; }
  app-item-gallery { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .photo-source-credit, .photo-source-credit a { color: var(--st-text-faint) !important; }

  /* ---------- notifications ---------- */
  app-notifications { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .notifications-list .notification { border-color: var(--st-border) !important; }
  .notifications-list .notification.not-viewed { background-color: var(--st-highlight) !important; }
  .notifications-list .notification .msg { color: var(--st-text-dim) !important; }
  .notifications-list .notification .msg em { color: var(--st-link) !important; }
  .notifications-list .notification .msg cite { color: var(--st-text) !important; }
  .notifications-list .notification .desktop-time, .notifications-list .notification .time { color: var(--st-text-dim) !important; }
  .notifications-list .notification .msg .system-msg {
    background-color: var(--st-hover) !important;
    box-shadow: none !important;
    color: var(--st-text-dim) !important;
  }
  .notifications-list .notification .msg .system-msg .points-msg { color: var(--st-text-faint) !important; }

  /* ---------- messages / chat ---------- */
  .messages-list, .contacts-list { background-color: var(--st-surface) !important; }
  .list-message { color: var(--st-text) !important; border-color: var(--st-border) !important; }
  .list-message .text, .list-message .time { color: var(--st-text-dim) !important; }
  .list-message.new .time { color: var(--st-accent) !important; }
  .contacts-list .list-contact .nickname { color: var(--st-text-dim) !important; }
  /* search + "online now" bar above contacts (Material's default #f5f5f5 toolbar) */
  mat-toolbar.second-navbar { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .chat-message-area .chat-message .msg-content { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .chat-message-area .chat-message .msg-content .msg-content-timestamp { color: var(--st-text-faint) !important; }
  .chat-message-area.user-msg .chat-message .msg-content { background-color: var(--st-accent-2) !important; color: var(--st-on-accent) !important; }
  .chat-message-area.user-msg .chat-message .msg-content .msg-content-timestamp {
    color: var(--st-on-accent-dim) !important;
  }
  .chat-messages-list .date-line .text { color: var(--st-text-dim) !important; }
  .hide-chat-area-message { color: var(--st-text-faint) !important; }
  .message-bar { background-color: var(--st-surface) !important; border-color: var(--st-border) !important; }
  .message-bar .message-input, .message-bar textarea { background-color: transparent !important; color: var(--st-text) !important; border-color: var(--st-border) !important; }
  .message-bar mat-icon:not(.mat-icon-send) { color: var(--st-text-faint) !important; }
  .emoji-select-button { background-color: var(--st-surface) !important; }
  .emoji-selector { background-color: var(--st-surface-2) !important; }
  .emoji-selector .categories .mat-tab-header { background-color: var(--st-surface-3) !important; border-color: var(--st-border) !important; }

  /* ---------- profile ---------- */
  .profile-avatar-card .background { background-color: var(--st-accent-2) !important; }
  .profile-avatar-card .avatar, app-user-profile .user-profile.avatar {
    background-color: var(--st-bg) !important;
    border-color: var(--st-bg) !important;
  }
  .profile-avatar-card .nickname:not(.light-color), app-user-profile .nickname { color: var(--st-text) !important; }
  app-user-profile .label, .stats-tabs .tab > div { color: var(--st-text-dim) !important; }
  .stats-tabs .tab, app-user-profile .tab, .profile-about, .profile-actions .actions-title { color: var(--st-text-dim) !important; }
  app-user-profile svg text { fill: var(--st-text-dim) !important; } /* activity chart axis labels */
  .profile-text-status { border-color: var(--st-border) !important; }
  .profile-text-status:not([style*="background"]), .profile-text-status:not([style*="background"]) * {
    color: var(--st-text-dim) !important;
  }
  .profile-avater-img-container.online.online-theme-white { border-color: var(--st-surface) !important; }

  /* ---------- channels / explore ---------- */
  /* the channel's section tabs are a white bar in the original (outranks the green tab-bar rule above) */
  body .channel-top-unit mat-tab-group.mat-tab-group.second-navbar-tab-group .mat-tab-header {
    background-color: var(--st-surface) !important;
  }
  body .channel-top-unit mat-tab-group.mat-tab-group.second-navbar-tab-group :is(.mat-tab-label, .mat-tab-header a) {
    color: var(--st-text) !important;
  }
  .channel-top-unit .unit-bottom .second-navbar-tab-group { border-color: var(--st-border) !important; }
  .channel-top-unit mat-tab-group.mat-tab-group.second-navbar-tab-group .mat-ink-bar { background-color: var(--st-accent-2) !important; }
  .filter-sections { background-color: var(--st-surface) !important; }
  .filter-sections .mat-ink-bar { background-color: var(--st-text-dim) !important; }

  /* ---------- dialogs, sheets, login ---------- */
  .confirm-dialog { color: var(--st-text) !important; }
  .confirm-dialog .message { color: var(--st-text-dim) !important; }
  .action-list li { color: var(--st-text-dim) !important; border-color: var(--st-border) !important; }
  .register-login-announcement .text, .register-login-announcement .password-reset-link a { color: var(--st-text-dim) !important; }
  .register-login-announcement.signup a { color: var(--st-text) !important; }
  .login-signup-screen .login-big-icon { color: var(--st-text-faint) !important; }
  .login-signup-screen .login-big-icon .logged-user-card .user-avatar { border-color: var(--st-border) !important; }
  .login-signup-screen .login-signup-form .input-announcement text,
  .login-signup-screen .login-signup-form .signup-success-announcement .content { color: var(--st-text) !important; }
  .login-signup-screen .login-signup-form .input-announcement .caption,
  .login-signup-screen .login-signup-form .phone-validation-footnote { color: var(--st-text-faint) !important; }

  /* ---------- reports / admin views ---------- */
  .report { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .report .reported-item { color: var(--st-text) !important; }
  .report a, .report .reason .preText, .report .reported-extra-item { color: var(--st-text-dim) !important; }
  .report .reason, .report .reported-extra-item, .report .report-actions {
    background-color: var(--st-surface-2) !important;
    border-color: var(--st-border) !important;
  }

  /* ---------- native form controls ---------- */
  textarea, select,
  input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="button"]) {
    background-color: transparent !important;
    color: var(--st-text) !important;
    border-color: var(--st-border) !important;
  }
  .search-navbar input, .hidden-submit-button input { background-color: var(--st-surface-2) !important; }
  /* !important because the site's scoped component styles give many placeholders
     near-black colors that would vanish on dark themes ... */
  ::placeholder { color: var(--st-text-faint) !important; opacity: 1 !important; }
  /* ... but Material hides the placeholder while a field's label sits inside the empty
     field (otherwise the two overlap); keep it hidden there. */
  .mat-form-field-hide-placeholder .mat-input-element::placeholder,
  .mat-form-field-hide-placeholder .mat-select-placeholder {
    color: transparent !important;
  }
  select option { background-color: var(--st-surface) !important; color: var(--st-text) !important; }

  /* ---------- Angular Material ---------- */
  .mat-menu-panel, .mat-autocomplete-panel, .mat-select-content, .mat-select-panel-done-animating, .mat-bottom-sheet-container,
  .mat-expansion-panel, .mat-datepicker-content, .mat-table, .mat-paginator, .mat-tree,
  body:not(.modal-open) .mat-dialog-container {
    background-color: var(--st-surface) !important;
    color: var(--st-text) !important;
  }
  .mat-menu-item, .mat-option, .mat-list-item, .mat-list-option, .mat-nav-list .mat-list-item,
  .mat-expansion-panel-header-title, .mat-dialog-title, .mat-dialog-content, .mat-card-title,
  .mat-cell, .mat-header-cell, .mat-footer-cell, .mat-select-value, .mat-checkbox-label, .mat-radio-label-content,
  .mat-slide-toggle-content, .mat-calendar-body-cell-content, .mat-calendar-period-button {
    color: var(--st-text) !important;
  }
  .mat-menu-item { background-color: transparent !important; }
  .mat-menu-item .mat-icon:not([color]), .mat-menu-item-submenu-trigger::after,
  .mat-expansion-panel-header-description, .mat-expansion-indicator::after, .mat-card-subtitle,
  .mat-subheader, .mat-hint, .mat-select-arrow, .mat-form-field-label, .mat-datepicker-toggle,
  .mat-calendar-table-header, .mat-calendar-body-label, .mat-calendar-next-button, .mat-calendar-previous-button,
  .mat-paginator, .mat-paginator-page-size-select .mat-select-value, .mat-sort-header-arrow {
    color: var(--st-text-dim) !important;
  }
  .mat-select-placeholder, .mat-menu-item[disabled], .mat-option.mat-option-disabled,
  .mat-input-element:disabled, .mat-calendar-body-disabled > .mat-calendar-body-cell-content:not(.mat-calendar-body-selected) {
    color: var(--st-text-faint) !important;
  }
  .mat-menu-item:hover:not([disabled]), .mat-menu-item.cdk-keyboard-focused:not([disabled]),
  .mat-menu-item.cdk-program-focused:not([disabled]), .mat-menu-item-highlighted:not([disabled]),
  .mat-option:hover:not(.mat-option-disabled), .mat-option:focus:not(.mat-option-disabled),
  .mat-option.mat-active, .mat-option.mat-selected:not(.mat-option-multiple),
  .mat-nav-list .mat-list-item:hover, .mat-expansion-panel-header:hover,
  .mat-calendar-body-cell:not(.mat-calendar-body-disabled):hover > .mat-calendar-body-cell-content:not(.mat-calendar-body-selected) {
    background-color: var(--st-hover) !important;
  }
  .mat-autocomplete-panel .mat-option.mat-selected:not(.mat-active):not(:hover) { background-color: var(--st-surface) !important; }
  .mat-calendar-arrow { border-top-color: var(--st-text-dim) !important; }
  .mat-calendar-table-header-divider::after, .mat-divider, .mat-tab-header, .mat-tab-nav-bar,
  .mat-drawer-side, .mat-cell, .mat-header-cell, .mat-footer-cell, mat-row, mat-header-row, mat-footer-row,
  .mat-paginator-container, .mat-stroked-button:not([disabled]), .mat-button-toggle-group-appearance-standard {
    border-color: var(--st-border) !important;
  }
  .mat-calendar-table-header-divider::after { background-color: var(--st-border) !important; }
  .mat-calendar-body-today:not(.mat-calendar-body-selected) { border-color: var(--st-text-faint) !important; }
  .mat-calendar-body-selected { background-color: var(--st-accent) !important; color: var(--st-on-primary) !important; }

  .mat-tab-label, .mat-tab-link { color: var(--st-text) !important; }
  .mat-tab-header-pagination-chevron { border-color: var(--st-text) !important; }

  .mat-form-field-underline { background-color: var(--st-border-strong) !important; }
  .mat-form-field-ripple { background-color: var(--st-accent) !important; }
  .mat-focused .mat-form-field-label { color: var(--st-accent) !important; }
  .mat-form-field-appearance-outline .mat-form-field-outline { color: var(--st-border-strong) !important; }
  .mat-form-field-appearance-fill .mat-form-field-flex { background-color: var(--st-hover) !important; }
  .mat-input-element { caret-color: var(--st-accent) !important; color: var(--st-text) !important; }

  /* Error state (after the rules above so it wins over focus). The underline "ripple"
     is a bar painted with background-color. */
  .mat-error, .error-message, .modui.form-error,
  .mat-form-field-invalid .mat-form-field-label,
  .mat-form-field-invalid .mat-form-field-required-marker {
    color: var(--st-error) !important;
  }
  .mat-form-field-invalid .mat-form-field-ripple { background-color: var(--st-error) !important; }
  .mat-form-field-invalid .mat-input-element { caret-color: var(--st-error) !important; }
  .mat-form-field-appearance-outline.mat-form-field-invalid .mat-form-field-outline-thick { color: var(--st-error) !important; }
  .ng2-tag-input.ng2-tag-input--invalid { border-bottom-color: var(--st-error) !important; }

  .mat-checkbox-frame, .mat-radio-outer-circle { border-color: var(--st-text-dim) !important; }
  .mat-slide-toggle-bar { background-color: var(--st-border-strong) !important; }
  .mat-slide-toggle:not(.mat-checked) .mat-slide-toggle-thumb {
    background-color: var(--st-toggle-thumb) !important;
  }
  .mat-checked .mat-slide-toggle-bar { background-color: var(--st-accent-soft) !important; }

  .mat-flat-button:not(.mat-primary):not(.mat-accent):not(.mat-warn),
  .mat-raised-button:not(.mat-primary):not(.mat-accent):not(.mat-warn),
  .mat-fab:not(.mat-primary):not(.mat-accent):not(.mat-warn),
  .mat-mini-fab:not(.mat-primary):not(.mat-accent):not(.mat-warn) {
    background-color: var(--st-surface-2) !important;
    color: var(--st-text) !important;
  }
  .mat-button.mat-primary, .mat-icon-button.mat-primary, .mat-stroked-button.mat-primary { color: var(--st-accent) !important; }
  .mat-button.mat-accent, .mat-icon-button.mat-accent, .mat-stroked-button.mat-accent { color: var(--st-link) !important; }
  .mat-flat-button.mat-primary, .mat-raised-button.mat-primary, .mat-fab.mat-primary, .mat-mini-fab.mat-primary {
    background-color: var(--st-accent) !important;
    color: var(--st-on-primary) !important;
  }
  .mat-button-disabled, .mat-button[disabled], .mat-icon-button[disabled], .mat-flat-button[disabled],
  .mat-raised-button[disabled], .mat-stroked-button[disabled] {
    color: var(--st-text-faint) !important;
  }
  .mat-flat-button[disabled], .mat-raised-button[disabled], .mat-fab[disabled], .mat-mini-fab[disabled] {
    background-color: var(--st-hover) !important;
  }
  .mat-button-focus-overlay { background-color: var(--st-hover) !important; }
  .mat-button-toggle, .mat-button-toggle-appearance-standard { background-color: var(--st-surface) !important; color: var(--st-text) !important; }
  .mat-button-toggle-checked { background-color: var(--st-surface-3) !important; }
  .mat-chip.mat-standard-chip { background-color: var(--st-surface-3) !important; color: var(--st-text) !important; }
  .mat-list-item-disabled, .mat-button-toggle-disabled { background-color: var(--st-surface-2) !important; }

  /* ---------- phone layout (the site's own breakpoint) ---------- */
  @media only screen and (max-width: 899px) {
    /* Full-screen pages (question, notifications, settings ...) open in a layer that the
       site paints light only on phones: a #f6f6f6 wrapper, and every page inside it white
       unless the page sets its own #f6f6f6 (the photo-upload screen keeps its brand fill). */
    .elastic-layer-wrapper, .elastic-layer-overlay { background-color: var(--st-bg) !important; }
    .elastic-layer .component > * { background-color: var(--st-surface) !important; }
    .elastic-layer .component > :is(app-item-screen, app-messages, app-user-profile, app-item-revisions-dialog) {
      background-color: var(--st-bg) !important;
    }
    .elastic-layer .component > app-profile-photo { background: var(--st-brand-fill) !important; }
    /* the answer composer is white on phones whether open or closed */
    .add-item-footer { background-color: var(--st-surface) !important; }
  }

  /* Custom scrollbars defined by the site (chat, notifications, menus). */
  *::-webkit-scrollbar-thumb { background-color: var(--st-text-faint) !important; }
  *::-webkit-scrollbar { background-color: transparent !important; }
`) + `
/* Links that only had the browser's default blue. :where() keeps this at zero
   specificity so any color the site sets on a link still wins. */
:where(${ON}) a:any-link { color: var(--st-link); }
`;
    // ---- end ----
    return SHARED_CSS;
  };
})(globalThis);
