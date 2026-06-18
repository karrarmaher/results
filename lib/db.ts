import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const prismaClientSingleton = () => {
  // Use path from DATABASE_URL if available, otherwise default to dev.db
  const dbUrl = process.env.DATABASE_URL || 'file:resultr_v1_dev.db'
  const dbFile = dbUrl.startsWith('file:') ? dbUrl.substring(5) : dbUrl
  const dbPath = path.isAbsolute(dbFile) ? dbFile : path.join(process.cwd(), dbFile)
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
  return new PrismaClient({ adapter })
}

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma
