const { version } = require('../../package.json')

module.exports.notificationData = {
  events: [
    {
      name: 'onBookAdded',
      requiresLibrary: true,
      libraryMediaType: 'book',
      description: 'Triggered when a new audiobook is added to a library',
      descriptionKey: 'NotificationOnBookAddedDescription',
      variables: ['libraryItemId', 'libraryId', 'libraryName', 'bookTitle', 'bookSubtitle', 'bookAuthor', 'bookNarrator', 'bookSeries', 'bookDuration', 'bookPublishedYear', 'bookGenres', 'mediaTags', 'bookDescription', 'hasEpub3', 'addedAt', 'itemUrl', 'coverUrl'],
      defaults: {
        title: '{{bookTitle}}',
        body: 'Recently added to {{libraryName}} by {{bookAuthor}}.'
      },
      testData: {
        libraryItemId: 'li_notification_test',
        libraryId: 'lib_test',
        libraryName: 'Audiobooks',
        bookTitle: 'Project Hail Mary',
        bookSubtitle: 'A Novel',
        bookAuthor: 'Andy Weir',
        bookNarrator: 'Ray Porter',
        bookSeries: '',
        bookDuration: '16h 10m',
        bookPublishedYear: '2021',
        bookGenres: 'Science Fiction, Thriller',
        mediaTags: 'Sci-Fi, Space',
        bookDescription: 'Ryland Grace is the sole survivor on a desperate, last-chance mission—and if he fails, humanity and the earth itself will perish.',
        hasEpub3: 'Yes',
        addedAt: new Date().toISOString(),
        itemUrl: '',
        coverUrl: ''
      }
    },
    {
      name: 'onBookFinished',
      requiresLibrary: true,
      libraryMediaType: 'book',
      description: 'Triggered when a user finishes listening to an audiobook',
      descriptionKey: 'NotificationOnBookFinishedDescription',
      variables: ['libraryItemId', 'libraryId', 'libraryName', 'bookTitle', 'bookAuthor', 'bookSeries', 'bookDuration', 'username', 'userId', 'finishedAt', 'itemUrl', 'coverUrl'],
      defaults: {
        title: 'Recently Finished | {{bookTitle}}',
        body: '{{username}} finished {{bookTitle}} by {{bookAuthor}}.'
      },
      testData: {
        libraryItemId: 'li_notification_test',
        libraryId: 'lib_test',
        libraryName: 'Audiobooks',
        bookTitle: 'Dune',
        bookAuthor: 'Frank Herbert',
        bookSeries: 'Dune #1',
        bookDuration: '21h 2m',
        username: 'listener',
        userId: 'usr_test',
        finishedAt: new Date().toISOString(),
        itemUrl: '',
        coverUrl: ''
      }
    },
    {
      name: 'onBookStarted',
      requiresLibrary: true,
      libraryMediaType: 'book',
      description: 'Triggered when a user starts playing an audiobook',
      descriptionKey: 'NotificationOnBookStartedDescription',
      variables: ['libraryItemId', 'libraryId', 'libraryName', 'bookTitle', 'bookAuthor', 'bookSeries', 'bookDuration', 'username', 'deviceDescription', 'itemUrl', 'coverUrl'],
      defaults: {
        title: 'Now Listening | {{bookTitle}}',
        body: '{{username}} started listening to {{bookTitle}} on {{deviceDescription}}.'
      },
      testData: {
        libraryItemId: 'li_notification_test',
        libraryId: 'lib_test',
        libraryName: 'Audiobooks',
        bookTitle: 'The Way of Kings',
        bookAuthor: 'Brandon Sanderson',
        bookSeries: 'The Stormlight Archive #1',
        bookDuration: '45h 30m',
        username: 'listener',
        deviceDescription: 'Android / Audiobookshelf Plus',
        itemUrl: '',
        coverUrl: ''
      }
    },
    {
      name: 'onPodcastEpisodeDownloaded',
      requiresLibrary: true,
      libraryMediaType: 'podcast',
      description: 'Triggered when a podcast episode is auto-downloaded',
      descriptionKey: 'NotificationOnEpisodeDownloadedDescription',
      variables: ['libraryItemId', 'libraryId', 'podcastTitle', 'podcastAuthor', 'podcastDescription', 'podcastGenres', 'episodeTitle', 'episodeSubtitle', 'episodeDescription', 'libraryName', 'episodeId', 'mediaTags', 'itemUrl', 'coverUrl'],
      defaults: {
        title: 'New {{podcastTitle}} Episode!',
        body: '{{episodeTitle}} has been added to {{libraryName}} library.'
      },
      testData: {
        libraryItemId: 'li_notification_test',
        libraryId: 'lib_test',
        libraryName: 'Podcasts',
        mediaTags: 'TestTag1, TestTag2',
        podcastTitle: 'Abs Test Podcast',
        podcastAuthor: 'Audiobookshelf Plus',
        podcastDescription: 'Description of the Abs Test Podcast belongs here.',
        podcastGenres: 'TestGenre1, TestGenre2',
        episodeId: 'ep_notification_test',
        episodeTitle: 'Successful Test Episode',
        episodeSubtitle: 'Episode Subtitle',
        episodeDescription: 'Some description of the podcast episode.',
        itemUrl: '',
        coverUrl: ''
      }
    },
    {
      name: 'onBackupCompleted',
      requiresLibrary: false,
      description: 'Triggered when a backup is completed',
      descriptionKey: 'NotificationOnBackupCompletedDescription',
      variables: ['completionTime', 'backupPath', 'backupSize', 'backupCount', 'removedOldest'],
      defaults: {
        title: 'Backup Completed',
        body: 'Backup has been completed successfully.\n\nPath: {{backupPath}}\nSize: {{backupSize}} bytes\nCount: {{backupCount}}\nRemoved Oldest: {{removedOldest}}'
      },
      testData: {
        completionTime: '12:00 AM',
        backupPath: 'path/to/backup',
        backupSize: '1.23 MB',
        backupCount: '1',
        removedOldest: 'false'
      }
    },
    {
      name: 'onBackupFailed',
      requiresLibrary: false,
      description: 'Triggered when a backup fails',
      descriptionKey: 'NotificationOnBackupFailedDescription',
      variables: ['errorMsg'],
      defaults: {
        title: 'Backup Failed',
        body: 'Backup failed, check ABS logs for more information.\nError message: {{errorMsg}}'
      },
      testData: {
        errorMsg: 'Example error message'
      }
    },
    {
      name: 'onRSSFeedFailed',
      requiresLibrary: true,
      description: 'Triggered when the RSS feed request fails for an automatic episode download',
      descriptionKey: 'NotificationOnRSSFeedFailedDescription',
      variables: ['feedUrl', 'numFailed', 'title'],
      defaults: {
        title: 'RSS Feed Request Failed',
        body: 'Failed to request RSS feed for {{title}}.\nFeed URL: {{feedUrl}}\nNumber of failed attempts: {{numFailed}}'
      },
      testData: {
        title: 'Test RSS Feed',
        feedUrl: 'https://example.com/rss',
        numFailed: 3
      }
    },
    {
      name: 'onRSSFeedDisabled',
      requiresLibrary: true,
      description: 'Triggered when automatic episode downloads are disabled due to too many failed attempts',
      descriptionKey: 'NotificationOnRSSFeedDisabledDescription',
      variables: ['feedUrl', 'numFailed', 'title'],
      defaults: {
        title: 'Podcast Episode Download Schedule Disabled',
        body: 'Automatic episode downloads for {{title}} have been disabled due to too many failed RSS feed requests.\nFeed URL: {{feedUrl}}\nNumber of failed attempts: {{numFailed}}'
      },
      testData: {
        title: 'Test RSS Feed',
        feedUrl: 'https://example.com/rss',
        numFailed: 5
      }
    },
    {
      name: 'onTest',
      requiresLibrary: false,
      description: 'Event for testing the notification system',
      descriptionKey: 'NotificationOnTestDescription',
      variables: ['version'],
      defaults: {
        title: 'Test Notification on Audiobookshelf Plus {{version}}',
        body: 'Test notification body for Audiobookshelf Plus {{version}}.'
      },
      testData: {
        version: 'v' + version
      }
    }
  ]
}
