class PostcodeService {
  
  // ⭐ COMPLETE MALAYSIA POSTCODE ZONES
  POSTCODE_ZONES = {
    // CENTRAL ZONE (RM8)
    'Kuala Lumpur': { zone: 'central', postcodes: [[50000, 60000]] },
    'Selangor': { zone: 'central', postcodes: [[40000, 48999], [63000, 68000]] },
    'Putrajaya': { zone: 'central', postcodes: [[62000, 62999]] },
    
    // LOCAL (RM5)
    'Perak': { zone: 'local', postcodes: [[30000, 36999]] },

    // NORTH ZONE (RM8)
    'Penang': { zone: 'north', postcodes: [[10000, 14999]] },
    'Kedah': { zone: 'north', postcodes: [[5000, 9999]] },
    'Perlis': { zone: 'north', postcodes: [[1000, 2999]] },
    
    // SOUTH ZONE (RM12)
    'Johor': { zone: 'south', postcodes: [[79000, 82999], [83000, 86999]] },
    'Melaka': { zone: 'south', postcodes: [[75000, 78999]] },
    'Negeri Sembilan': { zone: 'south', postcodes: [[70000, 73999]] },
    
    // EAST COAST ZONE (RM8)
    'Pahang': { zone: 'east_coast', postcodes: [[25000, 28999], [39000, 39999], [49000, 49999], [69000, 69999]] },
    'Terengganu': { zone: 'east_coast', postcodes: [[20000, 24999]] },
    'Kelantan': { zone: 'east_coast', postcodes: [[15000, 19999]] },
    
    // EAST MALAYSIA ZONE (RM15)
    'Sabah': { zone: 'east_malaysia', postcodes: [[87000, 91999]] },
    'Sarawak': { zone: 'east_malaysia', postcodes: [[93000, 98999]] },
    'Labuan': { zone: 'east_malaysia', postcodes: [[87000, 87033]] }
  };

  SHIPPING_RATES = {
    central: 8,
    north: 8,
    south: 12,
    local: 5,
    east_coast: 8,
    east_malaysia: 15,
    'self-pickup': 0
  };

  // ⭐ EXPANDED POSTCODE DATABASE
  POSTCODE_DATABASE = {
    // Perak - Ipoh Area
    '30000': { city: 'Ipoh', state: 'Perak', area: 'Ipoh City Centre' },
    '30100': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Garden' },
    '30200': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Garden South' },
    '30300': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Old Town' },
    '30350': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Greentown' },
    '30450': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Tasek' },
    '30500': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Menglembu' },
    '30550': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Bercham' },
    '30600': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Pasir Puteh' },
    '30700': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Jelapang' },
    '30750': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Meru' },
    '30800': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Pengkalan' },
    '30900': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Simpang Pulai' },
    '30990': { city: 'Ipoh', state: 'Perak', area: 'Ipoh Tanjung Rambutan' },
    '31000': { city: 'Batu Gajah', state: 'Perak', area: 'Batu Gajah' },
    '31350': { city: 'Gopeng', state: 'Perak', area: 'Gopeng' },
    '31400': { city: 'Ipoh', state: 'Perak', area: 'Tambun' },
    '31650': { city: 'Ipoh', state: 'Perak', area: 'Chemor' },
    '32000': { city: 'Sitiawan', state: 'Perak', area: 'Sitiawan' },
    '33000': { city: 'Kuala Kangsar', state: 'Perak', area: 'Kuala Kangsar' },
    '34000': { city: 'Taiping', state: 'Perak', area: 'Taiping' },
    '35000': { city: 'Tapah', state: 'Perak', area: 'Tapah' },
    '36000': { city: 'Teluk Intan', state: 'Perak', area: 'Teluk Intan' },
    
    // Kuala Lumpur
    '50000': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'KL City Centre' },
    '50100': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'Bukit Bintang' },
    '50200': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'Chow Kit' },
    '50300': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'Kampung Baru' },
    '50400': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'Jalan Sultan Ismail' },
    '50450': { city: 'Kuala Lumpur', state: 'Kuala Lumpur', area: 'Jalan Ampang' },
    
    // Selangor
    '40000': { city: 'Shah Alam', state: 'Selangor', area: 'Shah Alam City Centre' },
    '40100': { city: 'Shah Alam', state: 'Selangor', area: 'Section 1-7' },
    '41000': { city: 'Klang', state: 'Selangor', area: 'Klang' },
    '43000': { city: 'Kajang', state: 'Selangor', area: 'Kajang' },
    '46000': { city: 'Petaling Jaya', state: 'Selangor', area: 'PJ Old Town' },
    '47000': { city: 'Petaling Jaya', state: 'Selangor', area: 'Sungai Way' },
    '47100': { city: 'Subang Jaya', state: 'Selangor', area: 'Subang Jaya' },
    '48000': { city: 'Rawang', state: 'Selangor', area: 'Rawang' },
    
    // Penang
    '10000': { city: 'Georgetown', state: 'Penang', area: 'Georgetown City' },
    '10100': { city: 'Georgetown', state: 'Penang', area: 'Penang Road' },
    '11000': { city: 'Balik Pulau', state: 'Penang', area: 'Balik Pulau' },
    '13000': { city: 'Butterworth', state: 'Penang', area: 'Butterworth' },
    '14000': { city: 'Bukit Mertajam', state: 'Penang', area: 'Bukit Mertajam' },
    
    // Johor
    '79000': { city: 'Johor Bahru', state: 'Johor', area: 'JB City Centre' },
    '80000': { city: 'Johor Bahru', state: 'Johor', area: 'Johor Bahru' },
    '81000': { city: 'Kulai', state: 'Johor', area: 'Kulai' },
    '83000': { city: 'Batu Pahat', state: 'Johor', area: 'Batu Pahat' },
    
    // Melaka
    '75000': { city: 'Melaka', state: 'Melaka', area: 'Melaka City' },
    '76000': { city: 'Alor Gajah', state: 'Melaka', area: 'Alor Gajah' },
    
    // Negeri Sembilan
    '70000': { city: 'Seremban', state: 'Negeri Sembilan', area: 'Seremban' },
    '71000': { city: 'Port Dickson', state: 'Negeri Sembilan', area: 'Port Dickson' },
    
    // Sabah
    '88000': { city: 'Kota Kinabalu', state: 'Sabah', area: 'KK City' },
    '90000': { city: 'Sandakan', state: 'Sabah', area: 'Sandakan' },
    
    // Sarawak
    '93000': { city: 'Kuching', state: 'Sarawak', area: 'Kuching City' },
    '94000': { city: 'Sibu', state: 'Sarawak', area: 'Sibu' }
  };

  /**
   * 🔍 Get zone and state from postcode
   */
  getZoneFromPostcode(postcode) {
    const cleanPostcode = postcode.toString().trim();
    const postcodeNum = parseInt(cleanPostcode);
    
    console.log(`\n🔍 Looking up postcode: ${cleanPostcode}`);
    
    // Search through all states
    for (const [state, data] of Object.entries(this.POSTCODE_ZONES)) {
      for (const [min, max] of data.postcodes) {
        if (postcodeNum >= min && postcodeNum <= max) {
          console.log(`✅ Found: ${state} (${data.zone})`);
          return {
            success: true,
            state: state,
            zone: data.zone,
            postcode: cleanPostcode,
            shippingRate: this.SHIPPING_RATES[data.zone]
          };
        }
      }
    }
    
    console.log(`❌ Postcode ${cleanPostcode} not found in database`);
    return {
      success: false,
      message: `Postcode ${cleanPostcode} not recognized. Please check your postcode.`
    };
  }

  /**
   * 🔍 Lookup postcode details (city, state, area)
   */
  lookupPostcode(postcode) {
    const cleanPostcode = postcode.toString().trim().replace(/\s/g, '');
    
    console.log(`📍 Postcode lookup for: ${cleanPostcode}`);
    
    // Check specific database first
    if (this.POSTCODE_DATABASE[cleanPostcode]) {
      console.log(`✅ Found in database:`, this.POSTCODE_DATABASE[cleanPostcode]);
      return {
        found: true,
        ...this.POSTCODE_DATABASE[cleanPostcode]
      };
    }
    
    // Use zone lookup as fallback
    const zoneResult = this.getZoneFromPostcode(cleanPostcode);
    if (zoneResult.success) {
      console.log(`✅ Found via zone lookup:`, zoneResult);
      return {
        found: true,
        state: zoneResult.state,
        city: zoneResult.state, // Use state name as city fallback
        area: `${zoneResult.zone} zone`,
        zone: zoneResult.zone
      };
    }
    
    console.log(`❌ Postcode not found`);
    return {
      found: false,
      message: 'Postcode not found. Please verify your postcode.'
    };
  }

  /**
   * ✅ Validate postcode format
   */
  validateFormat(postcode) {
    const cleanPostcode = postcode.toString().replace(/\s/g, '');
    return /^[0-9]{5}$/.test(cleanPostcode);
  }

  validatePostcode(postcode) {
    if (!this.validateFormat(postcode)) {
      return {
        valid: false,
        message: 'Postcode must be 5 digits (e.g., 30000)'
      };
    }
    return { valid: true };
  }
}

module.exports = new PostcodeService();
