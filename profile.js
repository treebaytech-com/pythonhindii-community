// profile.js
// Small, dependency-free display helpers shared by ui.js.

export function timeAgo(date) {
  if (!date) return "";
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";

  const steps = [
    [60, "minute"],
    [60, "hour"],
    [24, "day"],
    [30, "month"],
    [12, "year"]
  ];
  let value = seconds / 60;
  let unit = "minute";
  for (let i = 0; i < steps.length; i++) {
    const [amount, name] = steps[i];
    if (value < amount || i === steps.length - 1) {
      unit = name;
      break;
    }
    value = value / amount;
  }
  value = Math.floor(value);
  return `${value} ${unit}${value !== 1 ? "s" : ""} ago`;
}

export function initials(name) {
  if (!name) return "U";
  return name.trim().charAt(0).toUpperCase();
}

/** Returns HTML for an avatar: real Google photo if present, else initial. */
export function avatarHTML(displayName, photoURL, sizeClass) {
  const safeName = (displayName || "User").replace(/"/g, "&quot;");
  if (photoURL) {
    return `<img class="${sizeClass}" src="${photoURL}" alt="${safeName}" referrerpolicy="no-referrer">`;
  }
  return `<div class="${sizeClass} ph-avatar-fallback">${initials(displayName)}</div>`;
}
