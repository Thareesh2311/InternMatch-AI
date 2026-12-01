
import Notification from "../models/Notification.js";

const TYPES = new Set([
  "resume_ready",
  "resume_failed",
  "internship_saved",
  "application_recorded"
]);

const ALLOWED_URLS = new Set([
  "/resume",
  "/saved-internships",
  "/applications"
]);

export async function createActivityNotification({
  userId,
  eventKey,
  type,
  title,
  message,
  url
}) {
  if (
    !userId ||
    typeof eventKey !== "string" ||
    !eventKey.trim() ||
    !TYPES.has(type) ||
    typeof title !== "string" ||
    typeof message !== "string" ||
    !ALLOWED_URLS.has(url)
  ) {
    throw new Error(
      "Invalid notification event."
    );
  }

  const result = await Notification.updateOne(
    {
      user: userId,
      eventKey
    },
    {
      $setOnInsert: {
        user: userId,
        eventKey,
        type,
        title: title.slice(0, 120),
        message: message.slice(0, 300),
        url,
        readAt: null
      }
    },
    {
      upsert: true
    }
  );

  return result.upsertedCount === 1;
}

// Notification failures should not undo a
// successful resume/save/application action.
export async function recordNotificationSafely(
  notification
) {
  try {
    await createActivityNotification(
      notification
    );
  } catch (error) {
    console.error(
      "Notification creation failed:",
      error.name
    );
  }
}
