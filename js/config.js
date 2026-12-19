// Ajustes de la tienda. Cambia estos valores y recarga la página.
window.STORE_CONFIG = {
  name: 'NexTech',
  // Nombre de cada tienda (aparece en el carrito y en el mensaje de WhatsApp)
  brands: { tech: 'NexTech' },
  // Número de WhatsApp que recibe los pedidos, con código de país y sin espacios ni "+".
  // Ejemplo Costa Rica: '50688887777'
  whatsapp: '50660110050',
  currency: '₡',
  // Formas de entrega. fee = costo del envío; free = monto desde el cual ese envío es gratis.
  delivery: [
    { n: 'Mensajería en San José', fee: 2000, free: 15000 },
    { n: 'Correos al resto del país', fee: 3000 },
    { n: 'Retiro en punto de entrega', fee: 0 }
  ]
};
