const Logger = require('../../Logger')
const Notification = require('../Notification')
const { isNullOrNaN } = require('../../utils')

function normalizePublicUrl(raw) {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return trimmed
  } catch {
    return null
  }
}

class NotificationSettings {
  constructor(settings = null) {
    this.id = 'notification-settings'
    this.appriseType = 'api'
    this.appriseApiUrl = null
    this.publicUrl = null
    this.notifications = []
    this.maxFailedAttempts = 5
    this.maxNotificationQueue = 20 // once reached events will be ignored
    this.notificationDelay = 1000 // ms delay between firing notifications

    if (settings) {
      this.construct(settings)
    }
  }

  construct(settings) {
    this.appriseType = settings.appriseType
    this.appriseApiUrl = settings.appriseApiUrl || null
    this.publicUrl = normalizePublicUrl(settings.publicUrl)
    this.notifications = (settings.notifications || []).map((n) => new Notification(n))
    this.maxFailedAttempts = settings.maxFailedAttempts || 5
    this.maxNotificationQueue = settings.maxNotificationQueue || 20
    this.notificationDelay = settings.notificationDelay || 1000
  }

  toJSON() {
    return {
      id: this.id,
      appriseType: this.appriseType,
      appriseApiUrl: this.appriseApiUrl,
      publicUrl: this.publicUrl,
      notifications: this.notifications.map((n) => n.toJSON()),
      maxFailedAttempts: this.maxFailedAttempts,
      maxNotificationQueue: this.maxNotificationQueue,
      notificationDelay: this.notificationDelay
    }
  }

  get isUseable() {
    if (this.appriseApiUrl) return true
    return this.notifications.some((n) => n.enabled && (n.deliveryType === 'discord' || n.deliveryType === 'webhook'))
  }

  /**
   * Check whether an individual notification has a valid delivery transport configured.
   *
   * @param {Notification} notification
   * @returns {boolean}
   */
  isNotificationDeliverable(notification) {
    if (!notification || !notification.urls?.length) return false
    if (notification.deliveryType === 'discord' || notification.deliveryType === 'webhook') {
      return true
    }
    return !!this.appriseApiUrl
  }

  /**
   * @param {string} eventName
   * @param {string|null} [libraryId=null]
   * @returns {boolean} - TRUE if there are active notifications for the event
   */
  getHasActiveNotificationsForEvent(eventName, libraryId = null) {
    return this.getActiveNotificationsForEvent(eventName, libraryId).length > 0
  }

  /**
   * @param {string} eventName
   * @param {string|null} [libraryId=null]
   * @returns {Notification[]}
   */
  getActiveNotificationsForEvent(eventName, libraryId = null) {
    return this.notifications.filter((n) => {
      if (n.eventName !== eventName || !n.enabled) return false
      if (!this.isNotificationDeliverable(n)) return false
      if (n.libraryId && libraryId && n.libraryId !== libraryId) return false
      return true
    })
  }

  getNotification(id) {
    return this.notifications.find((n) => n.id === id)
  }

  removeNotification(id) {
    if (this.notifications.some((n) => n.id === id)) {
      this.notifications = this.notifications.filter((n) => n.id !== id)
      return true
    }
    return false
  }

  update(payload) {
    if (!payload) return false

    var hasUpdates = false
    if (payload.appriseApiUrl !== undefined && payload.appriseApiUrl !== this.appriseApiUrl) {
      this.appriseApiUrl = payload.appriseApiUrl || null
      hasUpdates = true
    }

    if (payload.publicUrl !== undefined) {
      const normalizedPublicUrl = normalizePublicUrl(payload.publicUrl)
      if (normalizedPublicUrl !== this.publicUrl) {
        this.publicUrl = normalizedPublicUrl
        hasUpdates = true
      }
    }

    const _maxFailedAttempts = isNullOrNaN(payload.maxFailedAttempts) ? 5 : Number(payload.maxFailedAttempts)
    if (_maxFailedAttempts !== this.maxFailedAttempts) {
      this.maxFailedAttempts = _maxFailedAttempts
      hasUpdates = true
    }

    const _maxNotificationQueue = isNullOrNaN(payload.maxNotificationQueue) ? 20 : Number(payload.maxNotificationQueue)
    if (_maxNotificationQueue !== this.maxNotificationQueue) {
      this.maxNotificationQueue = _maxNotificationQueue
      hasUpdates = true
    }

    return hasUpdates
  }

  createNotification(payload) {
    if (!payload) return false
    if (!payload.eventName || !payload.urls?.length) return false

    const notification = new Notification()
    notification.setData(payload)
    this.notifications.push(notification)
    return true
  }

  updateNotification(payload) {
    if (!payload) return false
    const notification = this.notifications.find((n) => n.id === payload.id)
    if (!notification) {
      Logger.error(`[NotificationSettings] updateNotification: Notification not found ${payload.id}`)
      return false
    }

    return notification.update(payload)
  }
}
module.exports = NotificationSettings
