CREATE TABLE `photo_blobs` (
	`photo_key` text NOT NULL,
	`chunk_index` integer NOT NULL,
	`data` text NOT NULL,
	`content_type` text,
	`etag` text,
	`total_size` integer,
	PRIMARY KEY(`photo_key`, `chunk_index`)
);
