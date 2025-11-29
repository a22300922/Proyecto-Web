// API Base URL - change this when deploying
const API_URL = "http://localhost:3000/api"

// DOM Elements
const flowersContainer = document.getElementById("flowersContainer")
const flowerForm = document.getElementById("flowerForm")
const submitBtn = document.getElementById("submitBtn")
const searchInput = document.getElementById("searchInput")

// Image upload elements
const imageUpload = document.getElementById("imageUpload")
const imageInput = document.getElementById("imageInput")
const previewImage = document.getElementById("previewImage")
const uploadPlaceholder = document.getElementById("uploadPlaceholder")

// Edit modal elements
const editModal = document.getElementById("editModal")
const editForm = document.getElementById("editForm")
const closeModal = document.getElementById("closeModal")
const deleteBtn = document.getElementById("deleteBtn")

// Edit image upload elements
const editImageUpload = document.getElementById("editImageUpload")
const editImageInput = document.getElementById("editImageInput")
const editPreviewImage = document.getElementById("editPreviewImage")
const editUploadPlaceholder = document.getElementById("editUploadPlaceholder")

// Current image data
let currentImageFile = null
let editImageFile = null
let editImageUrl = null // Keep track of existing image URL

// Initialize app
document.addEventListener("DOMContentLoaded", () => {
  loadFlowers()
  loadSelectOptions()
  setupEventListeners()
})

// Setup event listeners
function setupEventListeners() {
  // Submit new flower
  submitBtn.addEventListener("click", handleSubmit)

  // Search
  searchInput.addEventListener("input", debounce(handleSearch, 300))

  // Image upload for new flower
  imageUpload.addEventListener("click", () => imageInput.click())
  imageInput.addEventListener("change", (e) => handleImageChange(e, previewImage, uploadPlaceholder, "new"))

  // Edit image upload
  editImageUpload.addEventListener("click", () => editImageInput.click())
  editImageInput.addEventListener("change", (e) =>
    handleImageChange(e, editPreviewImage, editUploadPlaceholder, "edit"),
  )

  // Modal controls
  closeModal.addEventListener("click", closeEditModal)
  editModal.addEventListener("click", (e) => {
    if (e.target === editModal) closeEditModal()
  })

  // Edit form submit
  editForm.addEventListener("submit", handleEditSubmit)

  // Delete button
  deleteBtn.addEventListener("click", handleDelete)
}

// Load all flowers
async function loadFlowers() {
  try {
    const response = await fetch(`${API_URL}/flowers`)
    const flowers = await response.json()
    renderFlowers(flowers)
  } catch (error) {
    console.error("Error loading flowers:", error)
    showEmptyState("Error al cargar los registros")
  }
}

// Load select options from database
async function loadSelectOptions() {
  try {
    const [generos, origenes, epocas] = await Promise.all([
      fetch(`${API_URL}/generos`).then((r) => r.json()),
      fetch(`${API_URL}/origenes`).then((r) => r.json()),
      fetch(`${API_URL}/epocas`).then((r) => r.json()),
    ])

    // Populate selects in both forms
    populateSelect("genero", generos)
    populateSelect("origen", origenes)
    populateSelect("epoca_floracion", epocas)

    populateSelect("editGenero", generos, true)
    populateSelect("editOrigen", origenes, true)
    populateSelect("editEpocaFloracion", epocas, true)
  } catch (error) {
    console.error("Error loading select options:", error)
  }
}

// Populate a select element
function populateSelect(selectName, options, isById = false) {
  const select = isById ? document.getElementById(selectName) : document.querySelector(`select[name="${selectName}"]`)
  if (!select) return

  const defaultOption = select.options[0]
  select.innerHTML = ""
  select.appendChild(defaultOption)

  options.forEach((option) => {
    const opt = document.createElement("option")
    opt.value = option.nombre
    opt.textContent = option.nombre
    select.appendChild(opt)
  })
}

// Render flowers
function renderFlowers(flowers) {
  if (!flowers || flowers.length === 0) {
    showEmptyState("No hay registros aún. ¡Agrega tu primera flor!")
    return
  }

  flowersContainer.innerHTML = flowers
    .map(
      (flower) => `
        <div class="flower-card" data-id="${flower.id}">
            <img src="${flower.imagen_url || "/single-vibrant-flower.png"}" 
                 alt="${flower.nombre_comun}" 
                 class="flower-image"
                 onerror="this.src='/single-vibrant-flower.png'">
            <div class="flower-info">
                <h3 class="flower-name">${flower.nombre_comun}</h3>
                <p class="flower-description">${truncateText(flower.descripcion || "", 150)}</p>
            </div>
        </div>
        <div class="flower-actions">
            <button class="btn btn-primary" onclick="openEditModal(${flower.id})">Editar</button>
        </div>
    `,
    )
    .join("")
}

// Show empty state
function showEmptyState(message) {
  flowersContainer.innerHTML = `
        <div class="empty-state">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8z"/>
                <path d="M12 6v6l4 2"/>
            </svg>
            <p>${message}</p>
        </div>
    `
}

// Handle image change
function handleImageChange(event, previewEl, placeholderEl, type) {
  const file = event.target.files[0]
  if (file) {
    // Store file reference
    if (type === "new") {
      currentImageFile = file
    } else {
      editImageFile = file
    }

    // Show preview
    const reader = new FileReader()
    reader.onload = (e) => {
      previewEl.src = e.target.result
      previewEl.classList.add("visible")
      placeholderEl.style.display = "none"
    }
    reader.readAsDataURL(file)
  }
}

async function uploadImage(file) {
  const formData = new FormData()
  formData.append("imagen", file)

  const response = await fetch(`${API_URL}/upload`, {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    throw new Error("Error al subir la imagen")
  }

  const data = await response.json()
  return data.url
}

async function handleSubmit() {
  const formData = new FormData(flowerForm)

  const nombre_comun = formData.get("nombre_comun")
  if (!nombre_comun || !nombre_comun.trim()) {
    alert("Por favor ingresa el nombre común de la flor")
    return
  }

  try {
    // Upload image first if there is one
    let imagenUrl = null
    if (currentImageFile) {
      imagenUrl = await uploadImage(currentImageFile)
    }

    const data = {
      nombre_comun: formData.get("nombre_comun"),
      nombre_cientifico: formData.get("nombre_cientifico"),
      genero: formData.get("genero"),
      origen: formData.get("origen"),
      epoca_floracion: formData.get("epoca_floracion"),
      descripcion: formData.get("descripcion"),
      imagen_url: imagenUrl,
    }

    const response = await fetch(`${API_URL}/flowers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })

    if (response.ok) {
      flowerForm.reset()
      currentImageFile = null
      previewImage.classList.remove("visible")
      uploadPlaceholder.style.display = "flex"
      loadFlowers()
    } else {
      throw new Error("Error al guardar")
    }
  } catch (error) {
    console.error("Error:", error)
    alert("Error al guardar el registro")
  }
}

// Open edit modal
async function openEditModal(id) {
  try {
    const response = await fetch(`${API_URL}/flowers/${id}`)
    const flower = await response.json()

    document.getElementById("editId").value = flower.id
    document.getElementById("editNombreComun").value = flower.nombre_comun || ""
    document.getElementById("editNombreCientifico").value = flower.nombre_cientifico || ""
    document.getElementById("editGenero").value = flower.genero || ""
    document.getElementById("editOrigen").value = flower.origen || ""
    document.getElementById("editEpocaFloracion").value = flower.epoca_floracion || ""
    document.getElementById("editDescripcion").value = flower.descripcion || ""

    editImageUrl = flower.imagen_url
    editImageFile = null

    // Set image preview
    if (flower.imagen_url) {
      editPreviewImage.src = flower.imagen_url
      editPreviewImage.classList.add("visible")
      editUploadPlaceholder.style.display = "none"
    } else {
      editPreviewImage.classList.remove("visible")
      editUploadPlaceholder.style.display = "flex"
    }

    editModal.classList.add("active")
  } catch (error) {
    console.error("Error:", error)
    alert("Error al cargar el registro")
  }
}

// Close edit modal
function closeEditModal() {
  editModal.classList.remove("active")
  editForm.reset()
  editImageFile = null
  editImageUrl = null
  editPreviewImage.classList.remove("visible")
  editUploadPlaceholder.style.display = "flex"
}

async function handleEditSubmit(e) {
  e.preventDefault()

  const id = document.getElementById("editId").value

  try {
    // Upload new image if changed
    let imagenUrl = editImageUrl // Keep existing URL by default
    if (editImageFile) {
      imagenUrl = await uploadImage(editImageFile)
    }

    const data = {
      nombre_comun: document.getElementById("editNombreComun").value,
      nombre_cientifico: document.getElementById("editNombreCientifico").value,
      genero: document.getElementById("editGenero").value,
      origen: document.getElementById("editOrigen").value,
      epoca_floracion: document.getElementById("editEpocaFloracion").value,
      descripcion: document.getElementById("editDescripcion").value,
      imagen_url: imagenUrl,
    }

    const response = await fetch(`${API_URL}/flowers/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    })

    if (response.ok) {
      closeEditModal()
      loadFlowers()
    } else {
      throw new Error("Error al actualizar")
    }
  } catch (error) {
    console.error("Error:", error)
    alert("Error al actualizar el registro")
  }
}

// Handle delete
async function handleDelete() {
  const id = document.getElementById("editId").value

  if (!confirm("¿Estás seguro de que deseas eliminar este registro?")) {
    return
  }

  try {
    const response = await fetch(`${API_URL}/flowers/${id}`, {
      method: "DELETE",
    })

    if (response.ok) {
      closeEditModal()
      loadFlowers()
    } else {
      throw new Error("Error al eliminar")
    }
  } catch (error) {
    console.error("Error:", error)
    alert("Error al eliminar el registro")
  }
}

// Handle search
async function handleSearch(e) {
  const query = e.target.value.trim()

  if (!query) {
    loadFlowers()
    return
  }

  try {
    const response = await fetch(`${API_URL}/flowers/search?q=${encodeURIComponent(query)}`)
    const flowers = await response.json()
    renderFlowers(flowers)
  } catch (error) {
    console.error("Error searching:", error)
  }
}

// Utility: Truncate text
function truncateText(text, maxLength) {
  if (!text || text.length <= maxLength) return text
  return text.substring(0, maxLength) + "..."
}

// Utility: Debounce function
function debounce(func, wait) {
  let timeout
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout)
      func(...args)
    }
    clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

// Make openEditModal available globally
window.openEditModal = openEditModal
