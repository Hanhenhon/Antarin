const idr = (n) => 'Rp ' + n.toLocaleString('id-ID')

const categories = [
  { id: 'makanan', label: 'Makanan Utama', icon: 'Pizza' },
  { id: 'minuman', label: 'Minuman', icon: 'CupSoda' },
  { id: 'snack', label: 'Cemilan', icon: 'Cookie' },
  { id: 'fastfood', label: 'Fast Food', icon: 'Beef' },
  { id: 'nusantara', label: 'Masakan Nusantara', icon: 'Sandwich' },
  { id: 'koffe', label: 'Kopi & Kue', icon: 'Cookie' },
  { id: 'sushi', label: 'Sushi', icon: 'Pizza' },
  { id: 'seafood', label: 'Seafood', icon: 'Fish' },
]

const menu = [
  // Makanan Utama
  { id: 'm1', cat: 'makanan', name: 'Nasi Goreng Spesial', price: 45000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1512058560366-cd2427fb5851?w=400&q=80', description: 'Nasi goreng dengan telor, ayam, dan sate' },
  { id: 'm2', cat: 'makanan', name: 'Mie Ayam Bakso', price: 38000, rate: 4, photoUrl: 'https://images.unsplash.com/photo-1617093727343-374698b1b08d?w=400&q=80', description: 'Mie ayam khas dengan bakso sapi kenyal' },
  { id: 'm3', cat: 'makanan', name: 'Sate Ayam Madura', price: 42000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&q=80', description: 'Sate ayam bumbu kacang gurih manis' },
  { id: 'm4', cat: 'makanan', name: 'Ayam Goreng Kecap', price: 48000, rate: 4, photoUrl: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=400&q=80', description: 'Ayam goreng empuk dengan bumbu kecap meresap' },
  { id: 'm5', cat: 'makanan', name: 'Bakmi Jawa', price: 35000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=400&q=80', description: 'Bakmi goreng khas jawa dengan cita rasa otentik' },
  { id: 'm6', cat: 'makanan', name: 'Rendang Sapi', price: 55000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?w=400&q=80', description: 'Daging sapi empuk dengan bumbu rendang kaya rempah' },

  // Minuman
  { id: 'd1', cat: 'minuman', name: 'Es Teh Lemon', price: 12000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&q=80', description: 'Teh lemon dingin yang menyegarkan' },
  { id: 'd2', cat: 'minuman', name: 'Es Jeruk', price: 15000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=400&q=80', description: 'Perasan jeruk murni dingin' },
  { id: 'd3', cat: 'minuman', name: 'Es Campur', price: 18000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&q=80', description: 'Es campur manis dengan aneka buah dan jelly' },

  // Fast Food
  { id: 'b1', cat: 'fastfood', name: 'Burger Keju', price: 42000, rate: 4, photoUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80', description: 'Burger dengan daging sapi tebal dan keju lumer' },
  { id: 'b2', cat: 'fastfood', name: 'Pizza Pepperoni', price: 85000, rate: 5, photoUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80', description: 'Pizza tipis krispi dengan topping pepperoni' },
]

export { idr, categories, menu }