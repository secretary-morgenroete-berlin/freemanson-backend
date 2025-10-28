const express = require('express')
const body_parser = require('body-parser')
const cors = require('cors')
const path = require('path')
require('dotenv').config({ quiet: true });

const publicApi_routes = require('./routes/publicApi.route')


const port = process.env.PORT || 5000

const app = express()

app.use(body_parser.json())
app.use(body_parser.urlencoded({ extended: false }))
app.use(cors())


// Public APIs
app.use('/public/api', publicApi_routes)
console.log('abc');


app.listen(port, () => {
  console.log(`port listening on port ${port}`)
})
