const express = require("express")
const mysql = require("mysql2/promise")
const cors = require("cors")
const path = require("path")
const multer = require("multer")
const fs = require("fs")

const app = express()
const PORT = process.env.PORT || 3000

const uploadsDir = path.join(__dirname, "public", "uploads")
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir)
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1e9)
    const ext = path.extname(file.originalname)
    cb(null, uniqueName + ext)
  },
})

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase())
    const mimetype = allowedTypes.test(file.mimetype)
    if (extname && mimetype) {
      return cb(null, true)
    }
    cb(new Error("Solo se permiten imágenes (jpeg, jpg, png, gif, webp)"))
  },
})

app.use(cors())
app.use(express.json({ limit: "10mb" }))
app.use(express.urlencoded({ extended: true, limit: "10mb" }))
app.use(express.static(path.join(__dirname, "public")))

const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "flower_registry",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
})

async function testConnection() {
  try {
    const connection = await pool.getConnection()
    console.log("Connected to MySQL database successfully!")
    connection.release()
  } catch (error) {
    console.error("Error connecting to database:", error.message)
    console.log("Make sure XAMPP MySQL is running and the database is created.")
  }
}

testConnection()

app.post("/api/upload", upload.single("imagen"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No se subió ninguna imagen" })
  }
  const imagePath = "/uploads/" + req.file.filename
  res.json({ url: imagePath })
})

app.get("/api/flowers", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM flowers ORDER BY created_at DESC")
    res.json(rows)
  } catch (error) {
    console.error("Error fetching flowers:", error)
    res.status(500).json({ error: "Error al obtener los registros" })
  }
})

app.get("/api/flowers/:id", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM flowers WHERE id = ?", [req.params.id])

    if (rows.length === 0) {
      return res.status(404).json({ error: "Registro no encontrado" })
    }

    res.json(rows[0])
  } catch (error) {
    console.error("Error fetching flower:", error)
    res.status(500).json({ error: "Error al obtener el registro" })
  }
})

app.get("/api/flowers/search", async (req, res) => {
  try {
    const query = req.query.q || ""
    const searchTerm = `%${query}%`

    const [rows] = await pool.execute(
      `SELECT * FROM flowers 
             WHERE nombre_comun LIKE ? 
             OR nombre_cientifico LIKE ? 
             OR genero LIKE ?
             OR descripcion LIKE ?
             ORDER BY created_at DESC`,
      [searchTerm, searchTerm, searchTerm, searchTerm],
    )

    res.json(rows)
  } catch (error) {
    console.error("Error searching flowers:", error)
    res.status(500).json({ error: "Error en la búsqueda" })
  }
})

app.post("/api/flowers", async (req, res) => {
  try {
    const { nombre_comun, nombre_cientifico, genero, origen, epoca_floracion, descripcion, imagen_url } = req.body

    const [result] = await pool.execute(
      `INSERT INTO flowers 
             (nombre_comun, nombre_cientifico, genero, origen, epoca_floracion, descripcion, imagen_url) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nombre_comun, nombre_cientifico, genero, origen, epoca_floracion, descripcion, imagen_url],
    )

    res.status(201).json({
      id: result.insertId,
      message: "Registro creado exitosamente",
    })
  } catch (error) {
    console.error("Error creating flower:", error)
    res.status(500).json({ error: "Error al crear el registro" })
  }
})

app.put("/api/flowers/:id", async (req, res) => {
  try {
    const { nombre_comun, nombre_cientifico, genero, origen, epoca_floracion, descripcion, imagen_url } = req.body

    const [result] = await pool.execute(
      `UPDATE flowers SET 
             nombre_comun = ?, 
             nombre_cientifico = ?, 
             genero = ?, 
             origen = ?, 
             epoca_floracion = ?, 
             descripcion = ?, 
             imagen_url = ?
             WHERE id = ?`,
      [nombre_comun, nombre_cientifico, genero, origen, epoca_floracion, descripcion, imagen_url, req.params.id],
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Registro no encontrado" })
    }

    res.json({ message: "Registro actualizado exitosamente" })
  } catch (error) {
    console.error("Error updating flower:", error)
    res.status(500).json({ error: "Error al actualizar el registro" })
  }
})

app.delete("/api/flowers/:id", async (req, res) => {
  try {
    const [flowers] = await pool.execute("SELECT imagen_url FROM flowers WHERE id = ?", [req.params.id])
    const [result] = await pool.execute("DELETE FROM flowers WHERE id = ?", [req.params.id])

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Registro no encontrado" })
    }

    if (flowers[0]?.imagen_url && flowers[0].imagen_url.startsWith("/uploads/")) {
      const imagePath = path.join(__dirname, "public", flowers[0].imagen_url)
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath)
      }
    }

    res.json({ message: "Registro eliminado exitosamente" })
  } catch (error) {
    console.error("Error deleting flower:", error)
    res.status(500).json({ error: "Error al eliminar el registro" })
  }
})

app.get("/api/generos", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM generos ORDER BY nombre")
    res.json(rows)
  } catch (error) {
    console.error("Error fetching generos:", error)
    res.status(500).json({ error: "Error al obtener los géneros" })
  }
})

app.get("/api/origenes", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM origenes ORDER BY nombre")
    res.json(rows)
  } catch (error) {
    console.error("Error fetching origenes:", error)
    res.status(500).json({ error: "Error al obtener los orígenes" })
  }
})

app.get("/api/epocas", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM epocas_floracion ORDER BY id")
    res.json(rows)
  } catch (error) {
    console.error("Error fetching epocas:", error)
    res.status(500).json({ error: "Error al obtener las épocas" })
  }
})

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"))
})

// Catch-all para frontend SPA, ignorando rutas /api
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});


app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
  console.log(`API available at http://localhost:${PORT}/api`)
})
