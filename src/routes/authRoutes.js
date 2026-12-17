// Rotas de login

const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

// Login (POST para a senha nao aparecer na URL)
router.post('/secretaria', authController.loginSecretaria);
router.post('/admin', authController.loginAdmin);

module.exports = router;
