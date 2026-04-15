export const SAMPLE_SCHEMA = `// This is your Prisma schema file

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

/// A platform user account
model User {
  id          Int       @id @default(autoincrement())
  email       String    @unique
  username    String    @unique @db.VarChar(50)
  displayName String?
  passwordHash String   @map("password_hash")
  role        Role      @default(USER)
  status      UserStatus @default(ACTIVE)
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  deletedAt   DateTime?

  // Relations
  profile     Profile?
  posts       Post[]
  comments    Comment[]
  likes       Like[]
  followers   Follow[]  @relation("Following")
  following   Follow[]  @relation("Follower")
  sessions    Session[]

  @@map("users")
  @@index([createdAt])
  @@index([role, status])
}

/// Extended user profile information
model Profile {
  id          Int     @id @default(autoincrement())
  userId      Int     @unique @map("user_id")
  bio         String?
  avatarUrl   String? @map("avatar_url")
  websiteUrl  String? @map("website_url")
  location    String?
  birthDate   DateTime? @map("birth_date")

  user        User    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("profiles")
}

/// Blog post
model Post {
  id          Int       @id @default(autoincrement())
  title       String
  slug        String    @unique
  content     String
  excerpt     String?
  coverImage  String?   @map("cover_image")
  published   Boolean   @default(false)
  publishedAt DateTime? @map("published_at")
  authorId    Int       @map("author_id")
  categoryId  Int?      @map("category_id")
  viewCount   Int       @default(0) @map("view_count")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  author      User      @relation(fields: [authorId], references: [id], onDelete: Cascade)
  category    Category? @relation(fields: [categoryId], references: [id], onDelete: SetNull)
  comments    Comment[]
  likes       Like[]
  tags        PostTag[]

  @@map("posts")
  @@index([authorId])
  @@index([categoryId])
  @@index([published, publishedAt])
  @@index([slug])
}

model Comment {
  id        Int      @id @default(autoincrement())
  content   String
  authorId  Int      @map("author_id")
  postId    Int      @map("post_id")
  parentId  Int?     @map("parent_id")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  author    User     @relation(fields: [authorId], references: [id], onDelete: Cascade)
  post      Post     @relation(fields: [postId], references: [id], onDelete: Cascade)
  parent    Comment? @relation("CommentReplies", fields: [parentId], references: [id])
  replies   Comment[] @relation("CommentReplies")
  likes     Like[]

  @@map("comments")
  @@index([authorId])
  @@index([postId])
  @@index([parentId])
}

model Like {
  userId    Int      @map("user_id")
  postId    Int?     @map("post_id")
  commentId Int?     @map("comment_id")
  createdAt DateTime @default(now()) @map("created_at")

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  post      Post?    @relation(fields: [postId], references: [id], onDelete: Cascade)
  comment   Comment? @relation(fields: [commentId], references: [id], onDelete: Cascade)

  @@id([userId, postId, commentId])
  @@map("likes")
  @@index([postId])
  @@index([commentId])
}

model Follow {
  followerId  Int      @map("follower_id")
  followingId Int      @map("following_id")
  createdAt   DateTime @default(now()) @map("created_at")

  follower    User     @relation("Follower", fields: [followerId], references: [id], onDelete: Cascade)
  following   User     @relation("Following", fields: [followingId], references: [id], onDelete: Cascade)

  @@id([followerId, followingId])
  @@map("follows")
  @@index([followingId])
}

model Category {
  id          Int       @id @default(autoincrement())
  name        String    @unique
  slug        String    @unique
  description String?
  parentId    Int?      @map("parent_id")
  createdAt   DateTime  @default(now()) @map("created_at")

  parent      Category?  @relation("CategoryTree", fields: [parentId], references: [id])
  children    Category[] @relation("CategoryTree")
  posts       Post[]

  @@map("categories")
}

model Tag {
  id    Int       @id @default(autoincrement())
  name  String    @unique
  slug  String    @unique
  posts PostTag[]

  @@map("tags")
}

model PostTag {
  postId    Int @map("post_id")
  tagId     Int @map("tag_id")

  post      Post @relation(fields: [postId], references: [id], onDelete: Cascade)
  tag       Tag  @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([postId, tagId])
  @@map("post_tags")
}

model Session {
  id           String   @id @default(cuid())
  userId       Int      @map("user_id")
  token        String   @unique
  ipAddress    String?  @map("ip_address")
  userAgent    String?  @map("user_agent")
  expiresAt    DateTime @map("expires_at")
  createdAt    DateTime @default(now()) @map("created_at")

  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("sessions")
  @@index([userId])
  @@index([expiresAt])
}

enum Role {
  ADMIN
  MODERATOR
  USER
  GUEST
}

enum UserStatus {
  ACTIVE
  SUSPENDED
  DEACTIVATED
  PENDING_VERIFICATION
}
`;
