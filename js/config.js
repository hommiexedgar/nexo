// Ajustes de la tienda. Cambia estos valores y recarga la página.
window.STORE_CONFIG = {
  name: 'Nexo',
  // Nombre de cada tienda (aparece en el carrito y en el mensaje de WhatsApp)
  brands: { tech: 'Nexo' },
  // Número de WhatsApp que recibe los pedidos, con código de país y sin espacios ni "+".
  // Ejemplo Costa Rica: '50688887777'
  whatsapp: '50600000000',
  currency: '₡',
  deliveryOptions: [
    'Envío por Correos de Costa Rica',
    'Mensajería en GAM',
    'Retiro en punto de entrega'
  ]
};
