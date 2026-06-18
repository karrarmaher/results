import { fetchAdminData } from './lib/actions'

async function main() {
  try {
    const data = await fetchAdminData()
    console.log("Data fetched successfully!")
    // Try to JSON stringify to check for serialization issues
    JSON.stringify(data)
    console.log("Data is serializable!")
  } catch (e) {
    console.error("Fetch failed!", e)
  }
}

main()
