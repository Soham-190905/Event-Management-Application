-- Azure SQL Database has this on by default; local SQL Server and the CI container don't.
IF (SELECT is_read_committed_snapshot_on FROM sys.databases WHERE database_id = DB_ID()) = 0
  ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;

BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[users] (
    [id] NCHAR(36) NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [email] NVARCHAR(255) NOT NULL,
    [password_hash] NVARCHAR(255) NOT NULL,
    [role] NVARCHAR(32) NOT NULL,
    [phone] NVARCHAR(20),
    [organization] NVARCHAR(150),
    [designation] NVARCHAR(100),
    [time_zone] NVARCHAR(64) NOT NULL CONSTRAINT [users_time_zone_df] DEFAULT 'UTC',
    [created_at] DATETIME2 NOT NULL CONSTRAINT [users_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [users_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [users_email_key] UNIQUE NONCLUSTERED ([email])
);

-- CreateTable
CREATE TABLE [dbo].[events] (
    [id] NCHAR(36) NOT NULL,
    [organizer_id] NCHAR(36) NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [description] NVARCHAR(max) NOT NULL,
    [category] NVARCHAR(32) NOT NULL,
    [venue] NVARCHAR(200) NOT NULL,
    [start_at] DATETIME2 NOT NULL,
    [end_at] DATETIME2 NOT NULL,
    [capacity] INT NOT NULL,
    [requires_approval] BIT NOT NULL CONSTRAINT [events_requires_approval_df] DEFAULT 0,
    [approved_count] INT NOT NULL CONSTRAINT [events_approved_count_df] DEFAULT 0,
    [pending_count] INT NOT NULL CONSTRAINT [events_pending_count_df] DEFAULT 0,
    [cancelled_at] DATETIME2,
    [cancellation_reason] NVARCHAR(300),
    [created_at] DATETIME2 NOT NULL CONSTRAINT [events_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [events_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[registrations] (
    [id] NCHAR(36) NOT NULL,
    [event_id] NCHAR(36) NOT NULL,
    [user_id] NCHAR(36) NOT NULL,
    [status] NVARCHAR(32) NOT NULL,
    [full_name] NVARCHAR(100) NOT NULL,
    [email] NVARCHAR(255) NOT NULL,
    [phone] NVARCHAR(20) NOT NULL,
    [organization] NVARCHAR(150) NOT NULL,
    [designation] NVARCHAR(100) NOT NULL,
    [dietary_requirements] NVARCHAR(300),
    [accessibility_needs] NVARCHAR(300),
    [emergency_contact_name] NVARCHAR(100),
    [emergency_contact_phone] NVARCHAR(20),
    [referral_source] NVARCHAR(32),
    [notes] NVARCHAR(500),
    [consent_accepted] BIT NOT NULL,
    [registered_at] DATETIME2 NOT NULL,
    [decided_at] DATETIME2,
    [decided_by_id] NCHAR(36),
    [rejection_reason] NVARCHAR(300),
    [cancelled_at] DATETIME2,
    [cancelled_by_id] NCHAR(36),
    [cancel_reason] NVARCHAR(32),
    [created_at] DATETIME2 NOT NULL CONSTRAINT [registrations_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [registrations_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [registrations_event_id_user_id_key] UNIQUE NONCLUSTERED ([event_id],[user_id])
);

-- CreateTable
CREATE TABLE [dbo].[email_outbox] (
    [id] NCHAR(36) NOT NULL,
    [type] NVARCHAR(32) NOT NULL,
    [recipient_email] NVARCHAR(255) NOT NULL,
    [recipient_user_id] NCHAR(36),
    [payload] NVARCHAR(max) NOT NULL,
    [dedupe_key] NVARCHAR(191),
    [status] NVARCHAR(32) NOT NULL CONSTRAINT [email_outbox_status_df] DEFAULT 'PENDING',
    [attempts] INT NOT NULL CONSTRAINT [email_outbox_attempts_df] DEFAULT 0,
    [next_attempt_at] DATETIME2 NOT NULL,
    [locked_at] DATETIME2,
    [provider] NVARCHAR(20),
    [last_error] NVARCHAR(500),
    [sent_at] DATETIME2,
    [created_at] DATETIME2 NOT NULL CONSTRAINT [email_outbox_created_at_df] DEFAULT CURRENT_TIMESTAMP,
    [updated_at] DATETIME2 NOT NULL,
    CONSTRAINT [email_outbox_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [email_outbox_dedupe_key_key] UNIQUE NONCLUSTERED ([dedupe_key])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [events_organizer_id_start_at_idx] ON [dbo].[events]([organizer_id], [start_at]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [events_start_at_end_at_idx] ON [dbo].[events]([start_at], [end_at]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [events_category_start_at_idx] ON [dbo].[events]([category], [start_at]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [registrations_event_id_status_registered_at_idx] ON [dbo].[registrations]([event_id], [status], [registered_at]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [registrations_user_id_status_idx] ON [dbo].[registrations]([user_id], [status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [email_outbox_status_next_attempt_at_idx] ON [dbo].[email_outbox]([status], [next_attempt_at]);

-- AddForeignKey
ALTER TABLE [dbo].[events] ADD CONSTRAINT [events_organizer_id_fkey] FOREIGN KEY ([organizer_id]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[registrations] ADD CONSTRAINT [registrations_event_id_fkey] FOREIGN KEY ([event_id]) REFERENCES [dbo].[events]([id]) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[registrations] ADD CONSTRAINT [registrations_user_id_fkey] FOREIGN KEY ([user_id]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[registrations] ADD CONSTRAINT [registrations_decided_by_id_fkey] FOREIGN KEY ([decided_by_id]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[registrations] ADD CONSTRAINT [registrations_cancelled_by_id_fkey] FOREIGN KEY ([cancelled_by_id]) REFERENCES [dbo].[users]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[email_outbox] ADD CONSTRAINT [email_outbox_recipient_user_id_fkey] FOREIGN KEY ([recipient_user_id]) REFERENCES [dbo].[users]([id]) ON DELETE SET NULL ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

