import http from 'http'

async function check() {
  console.log("Checking http://localhost:3000/admin...")
  http.get('http://localhost:3000/admin', (res) => {
    console.log(`Status Code: ${res.statusCode}`)
    res.on('data', (d) => {
      // process.stdout.write(d)
    })
  }).on('error', (e) => {
    console.error(e)
  })
}

setTimeout(check, 5000)
